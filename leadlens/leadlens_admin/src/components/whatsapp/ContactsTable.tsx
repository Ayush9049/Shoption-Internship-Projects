import React from 'react';
import { Trash2, Users, Search } from 'lucide-react';
import { Contact } from '@/lib/whatsappApi';

interface ContactsTableProps {
  contacts: Contact[];
  onRemoveContact: (index: number) => void;
}

export function ContactsTable({ contacts, onRemoveContact }: ContactsTableProps) {
  const [searchTerm, setSearchTerm] = React.useState('');

  const filteredContacts = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm)
  );

  return (
    <div className="bg-[#080E1E] border border-slate-800/80 rounded-xl overflow-hidden shadow-xl flex flex-col max-h-[420px]">
      {/* Header bar and info count */}
      <div className="px-5 py-3.5 border-b border-slate-800/80 bg-slate-900/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="h-4.5 w-4.5 text-cyan-400" />
          <span className="font-bold text-white text-sm">Campaign Broadcast Audience</span>
          <span className="px-2 py-0.5 bg-cyan-500/10 text-cyan-400 text-[10px] font-bold rounded-full border border-cyan-500/30">
            {contacts.length} loaded
          </span>
        </div>

        {/* Filter Input */}
        {contacts.length > 0 && (
          <div className="relative max-w-xs w-full sm:w-auto">
            <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-500">
              <Search className="h-3.5 w-3.5" />
            </span>
            <input
              type="text"
              placeholder="Search contacts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs focus:outline-hidden focus:border-cyan-500 text-slate-200 placeholder-slate-500"
            />
          </div>
        )}
      </div>

      {/* Contacts List Table */}
      <div className="flex-1 overflow-y-auto min-h-[150px] custom-scrollbar">
        {filteredContacts.length > 0 ? (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 bg-slate-900/30 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="px-5 py-3">#</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Phone</th>
                {contacts.length > 0 && contacts[0].variables && contacts[0].variables.map((_, varIdx) => (
                  <th key={varIdx} className="px-5 py-3">Variable {varIdx + 1}</th>
                ))}
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {filteredContacts.map((contact, index) => {
                const originalIndex = contacts.findIndex(
                  (c) => c.phone === contact.phone && c.name === contact.name
                );

                return (
                  <tr key={index} className="hover:bg-slate-800/30 transition-colors group">
                    <td className="px-5 py-3 text-slate-500 font-mono text-[10px]">{index + 1}</td>
                    <td className="px-5 py-3 font-semibold text-slate-200 capitalize">{contact.name}</td>
                    <td className="px-5 py-3 text-slate-400 font-mono">{contact.phone}</td>
                    {contact.variables && contact.variables.map((val, varIdx) => (
                      <td key={varIdx} className="px-5 py-3 text-cyan-300 font-medium font-mono">{val || '-'}</td>
                    ))}
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveContact(originalIndex !== -1 ? originalIndex : index)}
                        className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 rounded-md transition-all opacity-100 sm:opacity-0 group-hover:opacity-100"
                        title="Remove Contact"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
            <p className="text-sm font-medium text-slate-400">
              {contacts.length === 0 ? 'No contacts loaded yet' : 'No search matches found'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {contacts.length === 0 
                ? 'Upload an Excel or CSV file to start building the recipient list.' 
                : 'Try adjusting your search filters.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
