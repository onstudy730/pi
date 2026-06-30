import React from 'react';

const Input = ({ label, error, className = '', style, ...props }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {label && (
        <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-ink, #222)' }}>
          {label}
        </label>
      )}
      <input
        className={className}
        style={{
          width: '100%',
          padding: '10px 12px',
          fontSize: '0.9375rem',
          lineHeight: 1.4,
          borderRadius: '6px',
          border: error ? '1.5px solid var(--color-error, #c0392b)' : '1.5px solid var(--color-border, #e5e7eb)',
          background: 'var(--color-bg, #fff)',
          color: 'var(--color-ink, #222)',
          outline: 'none',
          transition: 'border-color 0.15s',
          boxSizing: 'border-box',
          ...style,
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = error ? 'var(--color-error, #c0392b)' : 'var(--color-primary, #e04a30)'
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = error ? 'var(--color-error, #c0392b)' : 'var(--color-border, #e5e7eb)'
        }}
        {...props}
      />
      {error && (
        <span style={{ fontSize: '0.8125rem', color: 'var(--color-error, #c0392b)' }}>{error}</span>
      )}
    </div>
  );
};

export default Input;
