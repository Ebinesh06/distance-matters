import type { Coordinates } from '@/types'

export const mapService = {
  getTileUrl(): string {
    return (
      import.meta.env.VITE_MAP_TILE_URL ||
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
    )
  },

  getTileAttribution(): string {
    return '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  },

  getDefaultCenter(): Coordinates {
    return { lat: 18.8, lng: 76.2 }
  },

  getDefaultZoom(): number {
    return 5
  },
}
