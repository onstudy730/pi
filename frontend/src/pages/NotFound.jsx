import React from 'react';
import { Link } from 'react-router-dom';

const NotFound = () => (
  <div className="min-h-screen bg-app flex items-center justify-center">
    <div className="text-center">
      <div className="text-7xl font-bold text-teal tabular">404</div>
      <p className="text-xl text-ink font-semibold mt-4">Page not found</p>
      <p className="text-muted mt-2 text-sm">The page you're looking for doesn't exist.</p>
      <Link to="/overview"
        className="mt-6 inline-block px-5 py-2.5 bg-teal text-white rounded-ctrl font-medium text-sm hover:bg-teal/90 transition-colors"
      >
        Back to Overview
      </Link>
    </div>
  </div>
);

export default NotFound;
