import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'FaceScan Admin', description: 'Attendance administration console' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
