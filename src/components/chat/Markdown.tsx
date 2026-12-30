"use client";

import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  ),
  pre: ({ children }) => (
    <div className="group relative">
      <pre>{children}</pre>
    </div>
  ),
};

/**
 * Rendering sicuro dell'output dei modelli: react-markdown non interpreta HTML
 * grezzo, quindi eventuali tag nella risposta vengono mostrati come testo.
 */
export const Markdown = memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="chat-markdown text-[15px] text-fog-50">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
});
