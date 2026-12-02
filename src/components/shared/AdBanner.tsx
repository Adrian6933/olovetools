import React from 'react';
import { AdSlot } from './AdSlot';

interface AdBannerProps {
  id: string;
  className?: string;
}

/** Manual ad block. Never above a tool: rebuilt tools place it after the result; older ones pass className="order-last" so it moves below the content. */
export const AdBanner: React.FC<AdBannerProps> = ({ id, className = '' }) => (
  <div id={id} className={`w-full max-w-5xl mx-auto my-8 ${className}`}>
    <AdSlot position="top" />
  </div>
);
