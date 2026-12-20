import { useEffect, useRef, useState } from 'react'
import { transcribe } from './transcribe.js'

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4']
const MIN_RECORDING_MS = 600
const MAX_RECORDING_MS = 30000
const SILENCE_MS = 1500
const VOICE_RMS = 0.015
const QUIET_RMS = 0.008
const POLL_MS = 50

const TOO_SHORT =
  'Rekamannya terlalu pendek. Ucapkan transaksinya sampai selesai, baru tekan Berhenti.'

const REJECTED_MESSAGES = {
  terlalu_pendek: TOO_SHORT,
  terlalu_panjang:
    'Rekamannya lebih dari 30 detik. Rekam satu transaksi saja, ya.',
  senyap:
    'Suaranya belum terdengar. Dekatkan mikrofon dan bicara sedikit lebih keras.',
}

const MIC_DENIED =
  'Izin mikrofon ditolak. Izinkan lewat ikon di sebelah alamat halaman, lalu coba lagi.'
const MIC_MISSING = 'Mikrofon tidak ditemukan. Sambungkan mikrofon, lalu coba lagi.'

const MIC_MESSAGES = {
  NotAllowedError: MIC_DENIED,
  SecurityError: MIC_DENIED,
  NotFoundError: MIC_MISSING,
  OverconstrainedError: MIC_MISSING,
  NotReadableError:
    'Mikrofon sedang dipakai aplikasi lain. Tutup dulu, lalu coba lagi.',
}

function releaseMic(stream) {
  stream.getTracks().forEach((track) => track.stop())
}

function rmsOf(analyser, buffer) {
  analyser.getByteTimeDomainData(buffer)
  let sum = 0
  for (let i = 0; i < buffer.length; i += 1) {
    const v = (buffer[i] - 128) / 128
    sum += v * v
  }
  return Math.sqrt(sum / buffer.length)
}

export function useRecorder({ berhentiSaatDiam = true } = {}) {
  const [status, setStatus] = useState('siap')
  const [seconds, setSeconds] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [errorKind, setErrorKind] = useState(null)
  const [analyser, setAnalyser] = useState(null)
  const recorderRef = useRef(null)
  const mountedRef = useRef(true)
  const cancelRef = useRef(false)
  const audioRef = useRef({ context: null, timer: null })

  function closeAudio() {
    const audio = audioRef.current
    clearInterval(audio.timer)
    audio.timer = null
    if (audio.context && audio.context.state !== 'closed') {
      audio.context.close().catch(() => {})
    }
    audio.context = null
    setAnalyser(null)
  }

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearInterval(audioRef.current.timer)
      const context = audioRef.current.context
      if (context && context.state !== 'closed') context.close().catch(() => {})
      const recorder = recorderRef.current
      if (recorder) {
        recorder.onstop = null
        releaseMic(recorder.stream)
      }
    }
  }, [])

  useEffect(() => {
    if (status !== 'merekam') return undefined
    const startedAt = Date.now()
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      250,
    )
    return () => clearInterval(timer)
  }, [status])

  function fail(message, kind = 'lainnya') {
    setError(message)
    setErrorKind(kind)
    setStatus('siap')
  }

  async function finish(recorder, chunks, durationMs) {
    releaseMic(recorder.stream)
    recorderRef.current = null
    closeAudio()

    if (cancelRef.current) {
      cancelRef.current = false
      setStatus('siap')
      return
    }

    const blob = new Blob(chunks, {
      type: recorder.mimeType || chunks[0]?.type,
    })
    if (durationMs < MIN_RECORDING_MS || blob.size === 0) {
      fail(TOO_SHORT, 'tidak_jelas')
      return
    }

    setStatus('mengirim')
    try {
      const data = await transcribe(blob)
      if (data.ditolak) {
        const kind = data.ditolak === 'terlalu_panjang' ? 'lainnya' : 'tidak_jelas'
        fail(REJECTED_MESSAGES[data.ditolak] ?? 'Rekaman tidak bisa diproses.', kind)
        return
      }
      if (!data.text || !data.text.trim()) {
        fail('Tidak ada kata yang terdengar jelas.', 'tidak_jelas')
        return
      }
      setResult(data)
      setStatus('siap')
    } catch (cause) {
      fail(cause.message)
    }
  }

  async function start() {
    setError('')
    setErrorKind(null)
    setResult(null)
    setSeconds(0)
    cancelRef.current = false

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      fail(
        'Mikrofon tidak bisa dipakai di halaman ini. Buka lewat localhost atau https.',
      )
      return
    }

    setStatus('meminta')
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      })
    } catch (cause) {
      const denied = cause.name === 'NotAllowedError' || cause.name === 'SecurityError'
      fail(
        MIC_MESSAGES[cause.name] ?? 'Mikrofon tidak bisa dipakai.',
        denied ? 'izin' : 'lainnya',
      )
      return
    }

    if (!mountedRef.current) {
      releaseMic(stream)
      return
    }

    try {
      const mimeType = MIME_TYPES.find((type) =>
        MediaRecorder.isTypeSupported(type),
      )
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      )
      const chunks = []
      const startedAt = Date.now()
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = () => finish(recorder, chunks, Date.now() - startedAt)
      recorder.start()
      recorderRef.current = recorder
      watchVoice(stream, startedAt)
      setStatus('merekam')
    } catch {
      releaseMic(stream)
      fail('Perekaman tidak bisa dimulai di browser ini.')
    }
  }

  function watchVoice(stream, startedAt) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    try {
      const context = new AudioCtx()
      const node = context.createAnalyser()
      node.fftSize = 512
      context.createMediaStreamSource(stream).connect(node)
      const buffer = new Uint8Array(node.fftSize)
      let heard = false
      let quietSince = 0
      audioRef.current.context = context
      setAnalyser(node)
      audioRef.current.timer = setInterval(() => {
        const now = Date.now()
        if (now - startedAt >= MAX_RECORDING_MS) {
          stop()
          return
        }
        if (!berhentiSaatDiam) return
        const rms = rmsOf(node, buffer)
        if (rms > VOICE_RMS) {
          heard = true
          quietSince = 0
        } else if (heard && rms < QUIET_RMS) {
          if (!quietSince) quietSince = now
          if (now - quietSince >= SILENCE_MS) stop()
        }
      }, POLL_MS)
    } catch {
      closeAudio()
    }
  }

  function batal() {
    const recorder = recorderRef.current
    if (recorder?.state === 'recording') {
      cancelRef.current = true
      recorder.stop()
      return
    }
    setError('')
    setErrorKind(null)
    setResult(null)
    setStatus('siap')
  }

  function stop() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  return { status, seconds, result, error, errorKind, analyser, start, stop, batal }
}
