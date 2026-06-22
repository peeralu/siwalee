import type { Metadata } from 'next';
import './manage.css';
import ManagePage from './ManagePage';

export const metadata: Metadata = {
  title: 'จัดการรายชื่อแขก · สีวลี บางนา',
};

export default function Page() {
  return <ManagePage />;
}
