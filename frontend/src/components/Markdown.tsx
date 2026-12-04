import { lazy, Suspense } from 'react';

const ReactMarkdown = lazy(() => import('react-markdown'));

/** Markdown renderer that loads its 118 kB library only when a note is actually shown. */
export default function Markdown({ children }: { children: string }) {
    return (<Suspense fallback={<p className="whitespace-pre-wrap">{children}</p>}><ReactMarkdown>{children}</ReactMarkdown></Suspense>);
}
