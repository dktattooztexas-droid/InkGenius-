/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import { TattooMachineIcon } from './icons';

const Header: React.FC<{onReset: () => void}> = ({ onReset }) => {
  return (
    <header className="w-full py-4 px-8 border-b border-amber-500/10 bg-black/30 backdrop-blur-sm sticky top-0 z-40">
      <div className="flex items-center justify-between">
          <div 
            className="flex items-center justify-center gap-3 cursor-pointer"
            onClick={onReset}
            title="Start New Design"
          >
              <TattooMachineIcon className="w-8 h-8 text-amber-400" />
              <h1 
                className="text-3xl font-bold tracking-wider text-gray-100" 
                style={{ fontFamily: "'Cinzel', serif" }}
              >
                InkGenius
              </h1>
          </div>
          {/* Future navigation can go here */}
      </div>
    </header>
  );
};

export default Header;
