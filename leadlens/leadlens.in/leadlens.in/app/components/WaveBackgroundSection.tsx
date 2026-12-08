"use client";

import Image from 'next/image';
import './WaveBackgroundSection.css';

/**
 * WaveBackgroundSection — Third Viewport
 */
const WaveBackgroundSection = ({ children }: { children?: React.ReactNode }) => {
  return (
    <section className="third-viewport">

      {/* ── Ribbon graphic ── */}
      <div className="ribbon-wrap" aria-hidden="true">
        <img
          src="/ribbon_bg.png"
          alt=""
          className="ribbon-graphic"
        />
      </div>

      {/* ── Content ── */}
      <div className="content-container">
        {children}
      </div>

    </section>
  );
};

export default WaveBackgroundSection;
