import LabBook from './LabBook';

export const metadata = { title: 'Book lab' };

/**
 * /lab/book — the app screen and the book without the envelope.
 *   ?spread=N   open at spread N (0 front cover … 10, 11 back cover)
 */
export default function Page() {
  return <LabBook />;
}
