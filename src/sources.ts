// Live data shown in the gauges: glasses battery (SDK), phone battery
// (Battery Status API in the WebView), time of day, and a compass heading.
import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'
import type { GaugeSource } from './data'

interface BatteryManagerLike extends EventTarget {
  level: number
  charging: boolean
}

export class Sources {
  glasses: number | null = null
  glassesCharging = false
  phone: number | null = null
  phoneCharging = false
  heading: number | null = null
  private glassesSn: string | null = null

  constructor(private onChange: () => void) {}

  async init(bridge: EvenAppBridge | null): Promise<void> {
    if (bridge) {
      try {
        const info = await bridge.getDeviceInfo()
        if (info) {
          this.glassesSn = info.sn
          this.readStatus(info.status)
        }
      } catch (e) {
        console.warn('getDeviceInfo failed', e)
      }
      bridge.onDeviceStatusChanged(status => {
        if (this.glassesSn && status.sn && status.sn !== this.glassesSn) return // e.g. ring status
        this.readStatus(status)
      })
    }

    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> }
    if (nav.getBattery) {
      try {
        const bat = await nav.getBattery()
        const read = () => {
          this.phone = Math.round(bat.level * 100)
          this.phoneCharging = bat.charging
          this.onChange()
        }
        read()
        bat.addEventListener('levelchange', read)
        bat.addEventListener('chargingchange', read)
      } catch { /* not available (e.g. iOS) */ }
    }

    const onOrient = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      if (typeof e.webkitCompassHeading === 'number') this.heading = e.webkitCompassHeading
      else if (e.absolute && typeof e.alpha === 'number') this.heading = (360 - e.alpha) % 360
    }
    window.addEventListener('deviceorientationabsolute', onOrient as EventListener)
    window.addEventListener('deviceorientation', onOrient as EventListener)
  }

  private readStatus(s: { batteryLevel?: number; isCharging?: boolean }): void {
    if (typeof s.batteryLevel === 'number') this.glasses = Math.round(s.batteryLevel)
    if (typeof s.isCharging === 'boolean') this.glassesCharging = s.isCharging
    this.onChange()
  }

  value(src: GaugeSource): number | null {
    switch (src) {
      case 'glasses': return this.glasses
      case 'phone': return this.phone
      case 'day': {
        const d = new Date()
        const mins = d.getHours() * 60 + d.getMinutes()
        return Math.round(100 - (mins / 1440) * 100)
      }
      case 'full': return 100
    }
  }

  charging(src: GaugeSource): boolean {
    // Glasses charge in their case (not worn), so only the phone gets a charging mark.
    return src === 'phone' && this.phoneCharging
  }
}
