import React from 'react';
import { Template } from '@/lib/whatsappApi';
import { X, Phone, ExternalLink, MessageSquare } from 'lucide-react';

interface WhatsAppPreviewModalProps {
  template: Template | null;
  onClose: () => void;
}

export function WhatsAppPreviewModal({ template, onClose }: WhatsAppPreviewModalProps) {
  if (!template) return null;

  // Extract components
  const headerComponent = template.components.find((c) => c.type === 'HEADER');
  const bodyComponent = template.components.find((c) => c.type === 'BODY');
  const footerComponent = template.components.find((c) => c.type === 'FOOTER');
  const buttonsComponent = template.components.find((c) => c.type === 'BUTTONS');

  // Parse WhatsApp formatting: *bold*, {{variables}}
  const renderFormattedBody = (text: string): React.ReactNode[] => {
    if (!text) return [];

    const tokenizeLine = (input: string, li: number): React.ReactNode[] => {
      const result: React.ReactNode[] = [];
      const varParts = input.split(/(\{\{\d+\}\})/g);

      varParts.forEach((part, vi) => {
        const varMatch = part.match(/\{\{(\d+)\}\}/);
        if (varMatch) {
          result.push(
            <span
              key={`var-${li}-${vi}`}
              className="inline-block bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 mx-0.5 rounded font-mono text-[10px] font-bold border border-emerald-500/30"
            >
              [Variable {varMatch[1]}]
            </span>
          );
        } else {
          const boldParts = part.split(/(\*[^*]+\*)/g);
          boldParts.forEach((bp, bi) => {
            const boldMatch = bp.match(/^\*([^*]+)\*$/);
            if (boldMatch) {
              result.push(
                <strong key={`bold-${li}-${vi}-${bi}`} className="font-bold text-white">
                  {boldMatch[1]}
                </strong>
              );
            } else {
              result.push(
                <React.Fragment key={`txt-${li}-${vi}-${bi}`}>{bp}</React.Fragment>
              );
            }
          });
        }
      });

      return result;
    };

    const lines = text.split('\n');
    const nodes: React.ReactNode[] = [];
    lines.forEach((line, li) => {
      nodes.push(...tokenizeLine(line, li));
      if (li < lines.length - 1) {
        nodes.push(<br key={`br-${li}`} />);
      }
    });
    return nodes;
  };

  const getFormattedTime = () => {
    const d = new Date();
    let hours = d.getHours();
    const minutes = d.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const minStr = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${minStr} ${ampm}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div 
        className="relative w-full max-w-lg bg-slate-900 rounded-2xl overflow-hidden shadow-2xl transition-all border border-slate-800 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950">
          <div>
            <h3 className="font-bold text-white text-sm tracking-tight capitalize">
              {template.name.replace(/_/g, ' ')}
            </h3>
            <p className="text-xs text-slate-400">Preview (Full WhatsApp Format)</p>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* WhatsApp Chat UI Wrapper */}
        <div className="flex-1 overflow-y-auto bg-[#0b141a] p-4 flex flex-col gap-3 custom-scrollbar">
          {/* WhatsApp Header bar inside mockup */}
          <div className="bg-[#1f2c34] text-white px-3 py-2.5 rounded-lg flex items-center gap-3 shadow-md border border-slate-800">
            <div className="h-9 w-9 bg-emerald-600 rounded-full flex items-center justify-center font-bold text-sm tracking-tight text-white border border-emerald-500/20">
              WA
            </div>
            <div>
              <p className="font-semibold text-xs leading-none text-white">WhatsApp Business</p>
              <p className="text-[10px] text-emerald-400 mt-0.5 leading-none">Official Account</p>
            </div>
          </div>

          {/* Chat area system timestamp */}
          <div className="mx-auto bg-slate-800/80 backdrop-blur-xs border border-slate-700/40 px-3 py-1 rounded-md shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Today</span>
          </div>

          {/* Realistic Message Bubble */}
          <div className="w-full space-y-2.5 flex flex-col items-start">
            
            {/* Main message bubble (Body + Footer) */}
            <div className="w-full max-w-[94%] bg-[#202c33] rounded-2xl shadow-md self-start overflow-hidden flex flex-col relative border border-slate-700/50 px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed break-words">
              {/* Single image header if NOT a Carousel */}
              {!template.components.some(c => c.type === 'CAROUSEL') && headerComponent && (
                <div className="pb-2 border-b border-slate-700/60 mb-2 bg-slate-900/60 -mx-3.5 -mt-2.5 p-3">
                  {headerComponent.format === 'TEXT' ? (
                    <span className="font-bold text-xs text-white block">
                      {headerComponent.text}
                    </span>
                  ) : headerComponent.format === 'IMAGE' && headerComponent.example?.header_handle?.[0] ? (
                    <img
                      src={headerComponent.example.header_handle[0]}
                      alt="Template Header"
                      className="w-full h-auto max-h-56 object-contain rounded-lg"
                    />
                  ) : null}
                </div>
              )}

              <div className="whitespace-pre-wrap [&>*]:inline text-slate-200">
                {bodyComponent?.text ? renderFormattedBody(bodyComponent.text) : 'Empty message body.'}
              </div>
              
              {footerComponent?.text && (
                <div className="text-[10px] text-slate-400 mt-1.5">
                  {footerComponent.text}
                </div>
              )}

              <div className="text-[9px] text-slate-400 text-right mt-1.5 font-mono select-none">
                {getFormattedTime()}
              </div>

              {/* Standard Template Buttons */}
              {!template.components.some(c => c.type === 'CAROUSEL') && buttonsComponent?.buttons && buttonsComponent.buttons.length > 0 && (
                <div className="border-t border-slate-700/60 bg-slate-900/50 flex flex-col divide-y divide-slate-700/60 -mx-3.5 -mb-2.5 mt-2.5">
                  {buttonsComponent.buttons.map((btn: any, idx: number) => {
                    if (btn.type === 'URL') {
                      return (
                        <a
                          key={idx}
                          href={btn.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.open(btn.url, '_blank');
                          }}
                          className="py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold text-cyan-400 hover:bg-slate-800/60 transition-colors select-none cursor-pointer"
                        >
                          <ExternalLink className="h-3 w-3 text-cyan-400 shrink-0" />
                          {btn.text}
                        </a>
                      );
                    }
                    if (btn.type === 'PHONE_NUMBER') {
                      return (
                        <a
                          key={idx}
                          href={`tel:${btn.phone_number}`}
                          onClick={(e) => {
                            e.stopPropagation();
                          }}
                          className="py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold text-cyan-400 hover:bg-slate-800/60 transition-colors select-none cursor-pointer"
                        >
                          <Phone className="h-3 w-3 text-cyan-400 shrink-0" />
                          {btn.text}
                        </a>
                      );
                    }
                    return (
                      <div
                        key={idx}
                        className="py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold text-cyan-400 select-none cursor-default"
                      >
                        <MessageSquare className="h-3 w-3 text-cyan-400 shrink-0" />
                        {btn.text}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Carousel Horizontal Scrollable Cards */}
            {template.components.some(c => c.type === 'CAROUSEL') && (
              <div className="w-full flex gap-3 overflow-x-auto pb-2.5 scrollbar-thin snap-x snap-mandatory">
                {template.components.find(c => c.type === 'CAROUSEL')?.cards?.map((card: any, cardIdx: number) => {
                  const cardHeader = card.components?.find((c: any) => c.type === 'HEADER');
                  const cardBody = card.components?.find((c: any) => c.type === 'BODY');
                  const cardButtons = card.components?.find((c: any) => c.type === 'BUTTONS');
                  const imageSrc = cardHeader?.example?.header_handle?.[0] || '';

                  return (
                    <div
                      key={cardIdx}
                      className="bg-[#202c33] rounded-xl shadow-md border border-slate-700/60 overflow-hidden w-[220px] shrink-0 snap-center flex flex-col"
                    >
                      {/* Card Image */}
                      {cardHeader?.format === 'IMAGE' && imageSrc && (
                        <div className="aspect-video bg-slate-900 border-b border-slate-700/60 flex items-center justify-center overflow-hidden">
                          <img
                            src={imageSrc}
                            alt={`Card ${cardIdx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      {/* Card Body */}
                      <div className="p-3 text-[11px] leading-relaxed text-slate-200 break-words flex-1 whitespace-pre-wrap [&>*]:inline">
                        {cardBody?.text ? renderFormattedBody(cardBody.text) : ''}
                      </div>
                      {/* Card Buttons */}
                      {cardButtons?.buttons && cardButtons.buttons.length > 0 && (
                        <div className="border-t border-slate-700/60 flex flex-col divide-y divide-slate-700/60 bg-slate-900/50">
                          {cardButtons.buttons.map((btn: any, idx: number) => {
                            if (btn.type === 'URL') {
                              return (
                                <a
                                  key={idx}
                                  href={btn.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    window.open(btn.url, '_blank');
                                  }}
                                  className="py-2 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-cyan-400 hover:bg-slate-800/60 transition-colors select-none cursor-pointer"
                                >
                                  <ExternalLink className="h-3 w-3 text-cyan-400 shrink-0" />
                                  {btn.text}
                                </a>
                              );
                            }
                            if (btn.type === 'PHONE_NUMBER') {
                              return (
                                <a
                                  key={idx}
                                  href={`tel:${btn.phone_number}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                  }}
                                  className="py-2 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-cyan-400 hover:bg-slate-800/60 transition-colors select-none cursor-pointer"
                                >
                                  <Phone className="h-3 w-3 text-cyan-400 shrink-0" />
                                  {btn.text}
                                </a>
                              );
                            }
                            return (
                              <div
                                key={idx}
                                className="py-2 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-cyan-400 select-none cursor-default"
                              >
                                <MessageSquare className="h-3 w-3 text-cyan-400 shrink-0" />
                                {btn.text}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 hover:text-white transition-colors"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
}
