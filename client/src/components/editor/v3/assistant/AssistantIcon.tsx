import React from 'react';

/**
 * The AI Assistant's mark: a listing home whose roof opens into a spark.
 * Drawn on lucide's 24px grid with a round 2px stroke, so it sits next to lucide icons and
 * picks up the same CSS sizing and `currentColor`.
 */
export function AssistantIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
    strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={['lucide', 'v3-assistant-icon', className].filter(Boolean).join(' ')}
    aria-hidden="true" focusable="false" {...props}>
    <path d="M3 11.5 11.5 4.4" />
    <path d="M5 9.8V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5" />
    <path d="M10 21v-4.5a2 2 0 0 1 4 0V21" />
    <path d="M18 2.5c.42 2.1 1.4 3.08 3.5 3.5-2.1.42-3.08 1.4-3.5 3.5-.42-2.1-1.4-3.08-3.5-3.5 2.1-.42 3.08-1.4 3.5-3.5Z" fill="currentColor" strokeWidth={1.2} />
  </svg>;
}
