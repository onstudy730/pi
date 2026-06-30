import React from 'react';

const variants = {
  primary: {
    bg: 'var(--color-primary, #e04a30)',
    hover: 'var(--color-primary-hover, #c43d26)',
    color: 'var(--color-bg, #fff)',
  },
  secondary: {
    bg: 'transparent',
    hover: 'var(--color-surface-hover, #f3f4f6)',
    color: 'var(--color-ink, #222)',
    border: 'var(--color-border, #e5e7eb)',
  },
  danger: {
    bg: 'var(--color-error, #c0392b)',
    hover: '#a8301e',
    color: 'var(--color-bg, #fff)',
  },
};

const sizes = {
  sm: { padding: '6px 12px', fontSize: '0.875rem' },
  md: { padding: '8px 16px', fontSize: '0.9375rem' },
  lg: { padding: '12px 24px', fontSize: '1rem' },
};

const Button = ({
  children, variant = 'primary', size = 'md', loading = false,
  disabled = false, className = '', style, ...props
}) => {
  const v = variants[variant]
  const s = sizes[size]

  return (
    <button
      className={className}
      disabled={disabled || loading}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        fontWeight: 500,
        borderRadius: '10px',
        border: v.border ? `1px solid ${v.border}` : 'none',
        background: v.bg,
        color: v.color,
        padding: s.padding,
        fontSize: s.fontSize,
        lineHeight: 1.4,
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: 'background 0.15s, transform 0.15s',
        outline: 'none',
        fontFamily: 'inherit',
        boxSizing: 'border-box',
        ...style,
      }}
      onMouseEnter={(e) => {
        if (!disabled && !loading) e.currentTarget.style.background = v.hover
      }}
      onMouseLeave={(e) => {
        if (!disabled) e.currentTarget.style.background = v.bg
      }}
      {...props}
    >
      {loading && <SpinnerIcon />}
      {children}
    </button>
  )
}

function SpinnerIcon() {
  return (
    <svg style={{ width: 16, height: 16, animation: 'spin 0.6s linear infinite' }} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity="0.25" />
      <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" opacity="0.75" />
    </svg>
  )
}

export default Button;
