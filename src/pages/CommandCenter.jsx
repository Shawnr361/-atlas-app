import React from 'react';
import PersistentOrb from '@/components/atlas/PersistentOrb';
import WhatsAppConnect from '@/components/atlas/WhatsAppConnect';

export default function CommandCenter() {
  return (
    <div className="min-h-screen lg:pl-20 pt-14 lg:pt-0 relative overflow-hidden bg-background">
      {/* The orb is the entire interface — nothing else */}
      <PersistentOrb />
      <WhatsAppConnect />
    </div>
  );
}