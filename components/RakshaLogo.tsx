"use client";
import React from 'react';

/**
 * Raksha mark: a kolam, one unbroken line drawn round four dots, like the drawing at a doorstep
 * that guards a home. One shape in the current colour (real holes, no white fill), so it reads on
 * light and dark. Source artwork: design/logo/final/raksha-mark.svg. The view box is cropped to
 * the mark, so it fills whatever size it is given.
 */
export const RAKSHA_MARK_PATH =
  'M80.08 80.08A48 48 0 0 1 175.92 80.08A48 48 0 0 1 175.92 175.92A48 48 0 0 1 80.08 175.92A48 48 0 0 1 80.08 80.08ZM96.31 87.28A32 32 0 1 1 159.69 87.28A8 8 0 0 0 168.72 96.31A32 32 0 1 1 168.72 159.69A8 8 0 0 0 159.69 168.72A32 32 0 1 1 96.31 168.72A8 8 0 0 0 87.28 159.69A32 32 0 1 1 87.28 96.31A8 8 0 0 0 96.31 87.28ZM128 83A11 11 0 1 1 128 105A11 11 0 1 1 128 83ZM162 117A11 11 0 1 1 162 139A11 11 0 1 1 162 117ZM128 151A11 11 0 1 1 128 173A11 11 0 1 1 128 151ZM94 117A11 11 0 1 1 94 139A11 11 0 1 1 94 117Z';

export default function RakshaLogo({ className = "w-12 h-12", color = "currentColor" }: { className?: string, color?: string }) {
  return (
    <svg className={className} viewBox="30.82 30.82 194.36 194.36" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path d={RAKSHA_MARK_PATH} fill={color} fillRule="evenodd" />
    </svg>
  );
}
