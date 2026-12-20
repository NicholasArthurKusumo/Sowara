import { Component } from 'react'

export default class BatasGalat extends Component {
  constructor(props) {
    super(props)
    this.state = { gagal: false }
  }

  static getDerivedStateFromError() {
    return { gagal: true }
  }

  componentDidCatch() {
    this.props.onGagal?.()
  }

  render() {
    return this.state.gagal ? null : this.props.children
  }
}
