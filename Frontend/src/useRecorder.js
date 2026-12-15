import { useEffect, useRef, useState } from 'react'
import { transcribe } from './transcribe.js'

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4']
const MIN_RECORDING_MS = 600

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

export function useRecorder() {
  const [status, setStatus] = useState('siap')
  const [seconds, setSeconds] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const recorderRef = useRef(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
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

  function fail(message) {
    setError(message)
    setStatus('siap')
  }

  async function finish(recorder, chunks, durationMs) {
    releaseMic(recorder.stream)
    recorderRef.current = null

    const blob = new Blob(chunks, {
      type: recorder.mimeType || chunks[0]?.type,
    })
    if (durationMs < MIN_RECORDING_MS || blob.size === 0) {
      fail(TOO_SHORT)
      return
    }

    setStatus('mengirim')
    try {
      const data = await transcribe(blob)
      if (data.ditolak) {
        fail(REJECTED_MESSAGES[data.ditolak] ?? 'Rekaman tidak bisa diproses.')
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
    setResult(null)
    setSeconds(0)

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      fail(
        'Mikrofon tidak bisa dipakai di halaman ini. Buka lewat localhost atau https.',
      )
      return
    }

    setStatus('meminta')
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (cause) {
      fail(MIC_MESSAGES[cause.name] ?? 'Mikrofon tidak bisa dipakai.')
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
      setStatus('merekam')
    } catch {
      releaseMic(stream)
      fail('Perekaman tidak bisa dimulai di browser ini.')
    }
  }

  function stop() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  return { status, seconds, result, error, start, stop }
}
