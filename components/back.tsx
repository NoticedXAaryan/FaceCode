import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export function Back({ href, label = 'Back' }: { href: string; label?: string }) {
  return <Link href={href} aria-label={label} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-sunk"><ArrowLeft className="size-6" /></Link>;
}
