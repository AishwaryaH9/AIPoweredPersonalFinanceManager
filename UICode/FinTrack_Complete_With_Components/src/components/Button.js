import React from 'react';

export default function Button({children, className='', ...props}) {
  return (
    <button {...props} className={'ft-btn ' + className}>
      {children}
    </button>
  );
}