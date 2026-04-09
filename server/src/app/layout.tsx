import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Pi Kiosk',
  description: 'Digital signage control plane for Raspberry Pi kiosks',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-gray-100 antialiased">{children}</body>
    </html>
  )
}
