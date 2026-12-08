'use client';

import React from 'react';
import { Building2, Database, ShieldCheck, Search, Server, ExternalLink, CheckCircle, Clock } from 'lucide-react';
import { CompanyRegistration } from '@/types/registration';

interface OrganizationsViewProps {
  registrations: CompanyRegistration[];
}

export const OrganizationsView: React.FC<OrganizationsViewProps> = ({ registrations }) => {
  // Derive approved registrations as provisioned organizations
  const approvedOrgs = registrations.filter(
    (r) => (r.status || '').toLowerCase() === 'approved'
  );

  return (
    <div className="space-y-6">
      {/* Organizations Header Banner */}
      <div className="bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950/80 border border-blue-900/40 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-950/80 border border-blue-800/60 text-xs font-semibold text-blue-400">
            <Building2 className="w-3.5 h-3.5 text-blue-400" />
            <span>Provisioned Tenant Organizations</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Tenant Organization Environments
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            Overview of all active multi-tenant databases, organization codes, and database connection instances provisioned for approved clients.
          </p>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-5 shadow-xl flex items-center space-x-4">
          <div className="p-3 bg-blue-950/80 border border-blue-800/60 text-blue-400 rounded-xl">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-white">{approvedOrgs.length}</div>
            <div className="text-xs text-slate-400 font-medium">Provisioned Tenants</div>
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-5 shadow-xl flex items-center space-x-4">
          <div className="p-3 bg-emerald-950/80 border border-emerald-800/60 text-emerald-400 rounded-xl">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-white">{approvedOrgs.length} Active</div>
            <div className="text-xs text-slate-400 font-medium">Tenant DB Schemas</div>
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-5 shadow-xl flex items-center space-x-4">
          <div className="p-3 bg-cyan-950/80 border border-cyan-800/60 text-cyan-400 rounded-xl">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-emerald-400">100% Operational</div>
            <div className="text-xs text-slate-400 font-medium">Database Cluster Health</div>
          </div>
        </div>
      </div>

      {/* Provisioned Organizations Table */}
      <div className="bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-xl">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Active Tenant Organizations</span>
          </h3>
          <span className="text-xs font-mono text-slate-400">{approvedOrgs.length} total entries</span>
        </div>

        {approvedOrgs.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <Clock className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-xs font-medium">No approved tenant organizations yet. Approve a registration from the Company Registrations menu to provision a tenant.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/90 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="py-3.5 px-6">Org ID & Code</th>
                  <th className="py-3.5 px-4">Company & Legal Name</th>
                  <th className="py-3.5 px-4">Tenant Database</th>
                  <th className="py-3.5 px-4">Contact Admin</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs text-slate-200">
                {approvedOrgs.map((org, index) => {
                  const orgId = org.id || index + 1;
                  const orgCode = `ORG_${orgId}`;
                  const dbName = `leadlens_tenant_${orgId}`;

                  return (
                    <tr key={org.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-4 px-6 font-mono">
                        <div className="font-bold text-blue-400">#{orgId}</div>
                        <div className="text-[11px] text-slate-400">{orgCode}</div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="font-bold text-slate-100">{org.companyName}</div>
                        <div className="text-[11px] text-slate-400">{org.legalName || org.companyName}</div>
                      </td>

                      <td className="py-4 px-4 font-mono text-xs">
                        <div className="flex items-center space-x-1.5 text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2.5 py-1 rounded-lg w-fit">
                          <Database className="w-3.5 h-3.5" />
                          <span>{dbName}</span>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="font-medium text-slate-200">{org.contactPerson}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{org.businessEmail}</div>
                      </td>

                      <td className="py-4 px-4 text-center">
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                          <CheckCircle className="w-3 h-3" />
                          <span>Active</span>
                        </span>
                      </td>

                      <td className="py-4 px-6 text-right">
                        <button
                          onClick={() => alert(`Tenant environment DB: ${dbName}\nOrg Code: ${orgCode}\nAdmin Email: ${org.businessEmail}`)}
                          className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold transition-all inline-flex items-center space-x-1"
                        >
                          <span>Manage Tenant</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
