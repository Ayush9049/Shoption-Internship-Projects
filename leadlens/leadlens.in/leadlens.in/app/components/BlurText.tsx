"use client";

import React from 'react';
import { motion } from 'framer-motion';

interface BlurTextProps {
  children: string;
  className?: string;
  animateBy?: 'words' | 'chars';
  direction?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  stepDuration?: number;
}

const BlurText: React.FC<BlurTextProps> = ({
  children,
  className = '',
  direction = 'top',
  delay = 120,
  stepDuration = 0.35,
}) => {
  // Split on newlines first, then on spaces
  const lines = children.split('\n');
  const splitItems = lines.map((line, i) => ({
    words: line.split(' '),
    key: i,
  }));

  const getWordHidden = () => {
    switch (direction) {
      case 'bottom': return { opacity: 0, y: 20,  filter: 'blur(8px)' };
      case 'left':   return { opacity: 0, x: -20, filter: 'blur(8px)' };
      case 'right':  return { opacity: 0, x: 20,  filter: 'blur(8px)' };
      default:       return { opacity: 0, y: -20, filter: 'blur(8px)' };
    }
  };

  const containerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: stepDuration,
        delayChildren: delay / 1000,
      },
    },
  };

  const wordVariants = {
    hidden: getWordHidden(),
    visible: {
      opacity: 1,
      y: 0,
      x: 0,
      filter: 'blur(0px)',
      transition: { duration: stepDuration, ease: 'easeOut' as const },
    },
  };

  return (
    <motion.div
      className={className}
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
    >
      {splitItems.map((section) => (
        <div key={section.key}>
          {section.words.map((word, idx) => (
            <React.Fragment key={idx}>
              <motion.span
                style={{ display: 'inline-block' }}
                variants={wordVariants}
              >
                {word}
              </motion.span>
              {idx < section.words.length - 1 && ' '}
            </React.Fragment>
          ))}
        </div>
      ))}
    </motion.div>
  );
};

export default BlurText;
