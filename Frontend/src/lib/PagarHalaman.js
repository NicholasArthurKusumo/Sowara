import { Component, createElement as el } from 'react'

export default class PagarHalaman extends Component {
  state = { gagal: false, offline: false }

  static getDerivedStateFromError() {
    return { gagal: true, offline: false }
  }

  cobaLagi = () => {
    const { online = () => navigator.onLine, muatUlang = () => window.location.reload() } = this.props
    if (!online()) this.setState({ offline: true })
    else muatUlang()
  }

  render() {
    if (!this.state.gagal) return this.props.children
    return el(
      'div',
      { className: 'gagal-muat', role: 'alert' },
      el('p', null, 'Halaman gagal dimuat. Periksa koneksi lalu coba lagi.'),
      el('button', { type: 'button', onClick: this.cobaLagi }, 'Coba lagi'),
      this.state.offline ? el('p', null, 'Masih offline. Sambungkan internet dulu, lalu coba lagi.') : null,
    )
  }
}
