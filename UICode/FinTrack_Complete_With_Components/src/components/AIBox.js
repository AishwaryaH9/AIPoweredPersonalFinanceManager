import React from 'react';

export default function AIBox({title, text}) {
  return (
    <div className="ft-ai-box" role="article" aria-label={title}>
      <div className="ft-ai-title">{title}</div>
      <div className="ft-ai-text">{text}</div>
    </div>
  );
}