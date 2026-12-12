'use client';

import React, { useState } from 'react';
import {
  Mail,
  FileDown,
  ExternalLink,
  Copy,
  Check,
  MapPin,
  Phone,
} from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '@/components/Icons';
import { PERSONAL_INFO } from '@/data/portfolioData';

export const ContactActions: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PERSONAL_INFO.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="border-t border-[#E7ECF4]/12 pt-4 space-y-4">
      <div className="flex flex-wrap gap-2.5">
        <a
          href={`mailto:${PERSONAL_INFO.email}`}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C69C63] text-[#050810] font-semibold text-xs sm:text-sm hover:bg-[#d4ae79] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E7ECF4]"
        >
          <Mail className="w-4 h-4" />
          <span>Get in Touch</span>
        </a>

        <a
          href={PERSONAL_INFO.resumePath}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#6499C9]/45 bg-[#142238]/75 text-[#E7ECF4] font-medium text-xs sm:text-sm hover:border-[#6499C9] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6499C9]"
        >
          <ExternalLink className="w-4 h-4 text-[#6499C9]" />
          <span>View Resume</span>
        </a>

        <a
          href={PERSONAL_INFO.resumePath}
          download="Abhishek_S_Nair_Resume.pdf"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E7ECF4]/18 bg-[#0B101B] text-[#E7ECF4] font-medium text-xs sm:text-sm hover:border-[#C69C63]/55 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
        >
          <FileDown className="w-4 h-4 text-[#C69C63]" />
          <span>Download Resume</span>
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="flex items-center justify-between gap-2 rounded border border-[#E7ECF4]/12 bg-[#0B101B]/80 px-3 py-2">
          <div className="min-w-0">
            <span className="block story-mono text-[9px] uppercase tracking-[0.16em] text-[#94A3B8]">
              Email
            </span>
            <a
              href={`mailto:${PERSONAL_INFO.email}`}
              className="text-[#E7ECF4] hover:text-[#C69C63] truncate block"
            >
              {PERSONAL_INFO.email}
            </a>
          </div>
          <button
            type="button"
            onClick={handleCopyEmail}
            aria-label="Copy email address"
            className="p-1.5 rounded border border-[#E7ECF4]/15 text-[#94A3B8] hover:text-[#E7ECF4] shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#C69C63]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded border border-[#E7ECF4]/12 bg-[#0B101B]/80 px-3 py-2">
          <div>
            <span className="block story-mono text-[9px] uppercase tracking-[0.16em] text-[#94A3B8]">
              Phone &amp; Location
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#E7ECF4]">
              <Phone className="w-3 h-3 text-[#6499C9]" />
              {PERSONAL_INFO.phone}
            </span>
            <span className="inline-flex items-center gap-1 text-[#94A3B8] ml-2">
              <MapPin className="w-3 h-3" />
              {PERSONAL_INFO.location}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <a
          href={PERSONAL_INFO.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded border border-[#E7ECF4]/12 bg-[#0B101B]/80 px-3 py-2.5 text-xs text-[#E7ECF4] hover:border-[#6499C9]/55 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6499C9]"
        >
          <span className="inline-flex items-center gap-2">
            <LinkedinIcon className="w-4 h-4 text-[#6499C9]" />
            <span>LinkedIn</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8]" />
        </a>

        <a
          href={PERSONAL_INFO.github}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded border border-[#E7ECF4]/12 bg-[#0B101B]/80 px-3 py-2.5 text-xs text-[#E7ECF4] hover:border-[#C69C63]/55 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C69C63]"
        >
          <span className="inline-flex items-center gap-2">
            <GithubIcon className="w-4 h-4 text-[#E7ECF4]" />
            <span>GitHub</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8]" />
        </a>
      </div>
    </div>
  );
};
