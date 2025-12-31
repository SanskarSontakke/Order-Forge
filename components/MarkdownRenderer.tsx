import React from 'react';
import ReactMarkdown from 'react-markdown';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = '' }) => {
  return (
    <div className={`prose prose-invert prose-sm max-w-none ${className}`}>
      <ReactMarkdown
        components={{
          h1: ({node, ...props}) => <h1 className="text-xl font-bold mb-2 text-blue-400 uppercase tracking-widest border-b border-blue-900 pb-2" {...props} />,
          h2: ({node, ...props}) => <h2 className="text-lg font-bold mb-2 mt-6 text-white uppercase tracking-wide flex items-center gap-2 before:content-[''] before:block before:w-1 before:h-4 before:bg-blue-400" {...props} />,
          h3: ({node, ...props}) => <h3 className="text-md font-bold mb-1 mt-4 text-slate-200 uppercase" {...props} />,
          ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-2 space-y-1 text-slate-300 marker:text-blue-400" {...props} />,
          ol: ({node, ...props}) => <ol className="list-decimal pl-5 mb-2 space-y-1 text-slate-300 marker:text-blue-400" {...props} />,
          li: ({node, ...props}) => <li className="text-slate-300 leading-relaxed" {...props} />,
          p: ({node, ...props}) => <p className="mb-2 text-slate-300 leading-relaxed" {...props} />,
          strong: ({node, ...props}) => <strong className="font-bold text-blue-400" {...props} />,
          blockquote: ({node, ...props}) => <blockquote className="border-l-2 border-blue-400 pl-4 italic text-slate-400 my-4 bg-slate-900/30 py-2 pr-2" {...props} />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer;