import type { Metadata } from 'next';
import './guests.css';
import GuestsPage from './GuestsPage';

export const metadata: Metadata = {
  title: 'รายชื่อแขก · สีวลี บางนา',
};

export default function Page() {
  return <GuestsPage />;
}
