import React, { useState } from 'react';
import { Template } from '@/lib/whatsappApi';
import { Phone, Video, MoreVertical, Paperclip, Smile, Mic, Send, ChevronLeft, Check, CheckCheck, Smartphone, Maximize2, ExternalLink, MessageSquare } from 'lucide-react';

interface WhatsAppPhoneMockupProps {
  template: Template | null;
  headerMediaUrl?: string;
  bodyParameters?: string[];
}

export function WhatsAppPhoneMockup({ template, headerMediaUrl, bodyParameters }: WhatsAppPhoneMockupProps) {
  const [viewMode, setViewMode] = useState<'phone' | 'full'>('phone');

  // Extract components
  const headerComponent = template?.components.find((c) => c.type === 'HEADER');
  const bodyComponent = template?.components.find((c) => c.type === 'BODY');
  const footerComponent = template?.components.find((c) => c.type === 'FOOTER');
  const buttonsComponent = template?.components.find((c) => c.type === 'BUTTONS');

  // Formatter: supports {{var}} replacement + *bold* + newlines
  const renderMockupBodyText = (text: string): React.ReactNode[] => {
    if (!text) return [];
    let k = 0;

    const tokenizeLine = (input: string): React.ReactNode[] => {
      const result: React.ReactNode[] = [];
      const varParts = input.split(/(\{\{\d+\}\})/g);

      varParts.forEach((part) => {
        const varMatch = part.match(/\{\{(\d+)\}\}/);
        if (varMatch) {
          const varIdx = parseInt(varMatch[1], 10) - 1;
          const customVal = bodyParameters && bodyParameters[varIdx] ? bodyParameters[varIdx] : null;
          if (customVal && customVal.trim()) {
            result.push(
              <span
                key={k++}
                className="inline-block bg-emerald-50 text-emerald-800 font-semibold underline decoration-emerald-300 px-0.5"
              >
                {customVal}
              </span>
            );
          } else {
            result.push(
              <span
                key={k++}
                className="inline-block bg-emerald-100 text-emerald-800 px-1 py-0.2 mx-0.5 rounded font-mono text-[9px] font-bold border border-emerald-200"
              >
                [Var {varMatch[1]}]
              </span>
            );
          }
        } else {
          const boldParts = part.split(/(\*[^*]+\*)/g);
          boldParts.forEach((bp) => {
            const boldMatch = bp.match(/^\*([^*]+)\*$/);
            if (boldMatch) {
              result.push(
                <strong key={k++} className="font-bold">
                  {boldMatch[1]}
                </strong>
              );
            } else {
              result.push(
                <React.Fragment key={k++}>{bp}</React.Fragment>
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
      nodes.push(...tokenizeLine(line));
      if (li < lines.length - 1) {
        nodes.push(<br key={k++} />);
      }
    });
    return nodes;
  };



  // Detect if template is a Carousel
  const carouselComponent = template?.components.find((c) => c.type === 'CAROUSEL');
  const isCarousel = !!carouselComponent;

  // Split comma-separated URLs for cards
  const getCardImageSrc = (cardIdx: number, cardComp: any) => {
    if (headerMediaUrl && headerMediaUrl.trim()) {
      const urls = headerMediaUrl.split(',').map(u => u.trim());
      if (urls[cardIdx]) return urls[cardIdx];
    }
    const header = cardComp?.components?.find((c: any) => c.type === 'HEADER');
    return header?.example?.header_handle?.[0] || '';
  };

  const getHeaderImageSrc = () => {
    if (headerMediaUrl && headerMediaUrl.trim()) {
      return headerMediaUrl.trim();
    }
    return headerComponent?.example?.header_handle?.[0] || '';
  };

  const getMockupTime = () => {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Helper to render card buttons
  const renderCardButtons = (buttonsComp: any) => {
    if (!buttonsComp?.buttons || buttonsComp.buttons.length === 0) return null;
    return (
      <div className="border-t border-gray-150 flex flex-col divide-y divide-gray-150 bg-gray-50/50">
        {buttonsComp.buttons.map((btn: any, idx: number) => {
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
                className="py-2 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-sky-600 hover:bg-sky-50 transition-colors select-none cursor-pointer"
              >
                <ExternalLink className="h-3 w-3 text-sky-600 shrink-0" />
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
                className="py-2 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-sky-600 hover:bg-sky-50 transition-colors select-none cursor-pointer"
              >
                <Phone className="h-3 w-3 text-sky-600 shrink-0" />
                {btn.text}
              </a>
            );
          }
          return (
            <div
              key={idx}
              className="py-2 px-3 flex items-center justify-center gap-1.5 text-[11px] font-bold text-sky-600 select-none cursor-default"
            >
              <MessageSquare className="h-3 w-3 text-sky-600 shrink-0" />
              {btn.text}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full max-w-[380px] mx-auto select-none space-y-3">
      {/* View Toggle Bar */}
      <div className="flex items-center justify-between bg-[#080E1E] border border-slate-800/80 rounded-xl p-1.5 shadow-lg">
        <div className="flex items-center gap-1.5 px-2">
          <Smartphone className="h-4 w-4 text-cyan-400" />
          <span className="text-xs font-bold text-white">Preview Mode</span>
        </div>
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('phone')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center gap-1 cursor-pointer ${viewMode === 'phone'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
              }`}
          >
            <Smartphone className="h-3 w-3" />
            Phone Frame
          </button>
          <button
            type="button"
            onClick={() => setViewMode('full')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all flex items-center gap-1 cursor-pointer ${viewMode === 'full'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
              }`}
          >
            <Maximize2 className="h-3 w-3" />
            Full Message
          </button>
        </div>
      </div>

      {viewMode === 'full' ? (
        /* Full Expanded Message Card (No height limits, shows ALL content & buttons at once) */
        <div className="bg-[#ece5dd] p-3.5 rounded-2xl border border-gray-200 shadow-md">
          {template ? (
            <div className="w-full space-y-3">
              {/* Main message bubble (Body + Footer) */}
              <div className="bg-white rounded-2xl shadow-xs overflow-hidden flex flex-col border border-white p-3.5 text-xs text-gray-900 leading-relaxed break-words">
                <div className="whitespace-pre-wrap [&>*]:inline">
                  {bodyComponent?.text ? renderMockupBodyText(bodyComponent.text) : 'Select templates to show body text.'}
                </div>
                
                {footerComponent?.text && (
                  <div className="text-[10px] text-gray-400 mt-2">
                    {footerComponent.text}
                  </div>
                )}
                
                <div className="flex items-center justify-end gap-1 mt-2 text-[9px] text-gray-400 font-mono">
                  <span>{getMockupTime()}</span>
                  <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
                </div>
              </div>

              {/* Carousel Cards Block */}
              {isCarousel && (
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin snap-x snap-mandatory">
                  {carouselComponent.cards?.map((card: any, cardIdx: number) => {
                    const cardHeader = card.components?.find((c: any) => c.type === 'HEADER');
                    const cardBody = card.components?.find((c: any) => c.type === 'BODY');
                    const cardButtons = card.components?.find((c: any) => c.type === 'BUTTONS');
                    const imageSrc = getCardImageSrc(cardIdx, card);

                    return (
                      <div
                        key={cardIdx}
                        className="bg-white rounded-xl shadow-xs border border-gray-200/60 overflow-hidden w-[220px] shrink-0 snap-center flex flex-col"
                      >
                        {/* Card Image */}
                        {cardHeader?.format === 'IMAGE' && imageSrc && (
                          <div className="aspect-video bg-gray-50 border-b border-gray-100 flex items-center justify-center overflow-hidden">
                            <img
                              src={imageSrc}
                              alt={`Card ${cardIdx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        {/* Card Body */}
                        <div className="p-3 text-[11px] leading-relaxed text-gray-700 break-words flex-1 whitespace-pre-wrap [&>*]:inline">
                          {cardBody?.text ? renderMockupBodyText(cardBody.text) : ''}
                        </div>
                        {/* Card Buttons */}
                        {cardButtons && renderCardButtons(cardButtons)}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-6 text-center text-xs text-gray-500">
              No template selected. Choose a template to view.
            </div>
          )}
        </div>
      ) : (
        /* Outer Smartphone Shell */
        <div className="relative mx-auto border-[12px] border-gray-900 rounded-[40px] shadow-xl overflow-hidden bg-gray-950 min-h-[640px] max-h-[740px] flex flex-col">
          {/* Notch / Speaker mesh */}
          <div className="absolute top-0 inset-x-0 h-5 flex justify-center z-30">
            <div className="bg-gray-900 w-36 h-4 rounded-b-xl flex items-center justify-center">
              <div className="w-12 h-1 bg-gray-800 rounded-full" />
            </div>
          </div>

          {/* Status Bar */}
          <div className="h-6 pt-1.5 px-6 flex justify-between items-center text-[10px] font-medium text-white bg-[#075e54] z-20">
            <span>{getMockupTime()}</span>
            <div className="flex items-center gap-1">
              <span className="h-2 w-2.5 bg-white rounded-2xs" />
              <span className="text-[9px]">LTE</span>
              <span className="h-2 w-4 border border-white rounded-2xs flex items-center p-0.5"><span className="h-full w-2/3 bg-white block" /></span>
            </div>
          </div>

          {/* Custom WhatsApp Interface Header */}
          <div className="bg-[#075e54] text-white px-3 py-2 flex items-center justify-between shadow-md z-10">
            <div className="flex items-center gap-1">
              <ChevronLeft className="h-4.5 w-4.5 -ml-1 text-emerald-100" />
              <div className="h-7 w-7 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-xs border border-emerald-500/30 text-white">
                C
              </div>
              <div>
                <h5 className="font-semibold text-xs leading-none">Customer Contact</h5>
                <p className="text-[8px] text-emerald-200 mt-0.5 leading-none">Online</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-emerald-100">
              <Video className="h-3.5 w-3.5" />
              <Phone className="h-3.5 w-3.5" />
              <MoreVertical className="h-3.5 w-3.5" />
            </div>
          </div>

          {/* Chat Wallpaper Container */}
          <div className="flex-1 bg-[#ece5dd] p-2.5 flex flex-col gap-2.5 overflow-y-auto relative">

            {/* Day Divider */}
            <div className="mx-auto bg-white/75 backdrop-blur-xs px-2.5 py-0.5 rounded text-[8px] font-semibold text-gray-500 uppercase tracking-wider shadow-2xs">
              Today
            </div>

            {/* Dynamic Mockup Message Bubble */}
            {template ? (
              <div className="w-full space-y-2 flex flex-col items-start">
                
                {/* Main message bubble (Body + Footer) */}
                <div className="w-full max-w-[94%] bg-white rounded-2xl shadow-xs self-start overflow-hidden flex flex-col border border-white relative px-2.5 py-2 text-[11px] text-gray-900 leading-normal break-words">
                  
                  {/* Single image header if NOT a Carousel */}
                  {!isCarousel && headerComponent && (
                    <div className="pb-1.5 border-b border-gray-100 mb-1.5 bg-gray-50/50 -mx-2.5 -mt-2 p-2">
                      {headerComponent.format === 'TEXT' ? (
                        <span className="font-bold text-[10px] text-gray-800 leading-tight block">
                          {headerComponent.text}
                        </span>
                      ) : headerComponent.format === 'IMAGE' && getHeaderImageSrc() ? (
                        <img
                          src={getHeaderImageSrc()}
                          alt="Template Header"
                          className="w-full h-auto max-h-36 object-cover rounded-md"
                        />
                      ) : null}
                    </div>
                  )}

                  <div className="whitespace-pre-wrap [&>*]:inline">
                    {bodyComponent?.text ? renderMockupBodyText(bodyComponent.text) : 'Select templates to show body text.'}
                  </div>
                  
                  {footerComponent?.text && (
                    <div className="text-[9px] text-gray-400 mt-1">
                      {footerComponent.text}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-1 mt-1 text-[8px] text-gray-400 font-mono">
                    <span>{getMockupTime()}</span>
                    <CheckCheck className="h-3 w-3 text-sky-500" />
                  </div>

                  {/* Standard Template Buttons */}
                  {!isCarousel && buttonsComponent?.buttons && buttonsComponent.buttons.length > 0 && (
                    <div className="border-t border-gray-100 flex flex-col divide-y divide-gray-100 bg-gray-50/50 -mx-2.5 -mb-2 mt-2">
                      {buttonsComponent.buttons.map((btn: any, idx: number) => {
                        if (btn.type === 'URL') {
                          return (
                            <a
                              key={idx}
                              href={btn.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="py-1.5 px-2 flex items-center justify-center gap-1 text-[10px] font-bold text-sky-600 hover:bg-sky-50 transition-colors select-none"
                            >
                              <ExternalLink className="h-3 w-3 text-sky-600 shrink-0" />
                              {btn.text}
                            </a>
                          );
                        }
                        if (btn.type === 'PHONE_NUMBER') {
                          return (
                            <a
                              key={idx}
                              href={`tel:${btn.phone_number}`}
                              className="py-1.5 px-2 flex items-center justify-center gap-1 text-[10px] font-bold text-sky-600 hover:bg-sky-50 transition-colors select-none"
                            >
                              <Phone className="h-3 w-3 text-sky-600 shrink-0" />
                              {btn.text}
                            </a>
                          );
                        }
                        return (
                          <div key={idx} className="py-1.5 px-2 flex items-center justify-center gap-1 text-[10px] font-bold text-sky-600 select-none cursor-default">
                            <MessageSquare className="h-3 w-3 text-sky-600 shrink-0" />
                            {btn.text}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Carousel Horizontal Scrollable Cards */}
                {isCarousel && (
                  <div className="w-full flex gap-2.5 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory max-w-full">
                    {carouselComponent.cards?.map((card: any, cardIdx: number) => {
                      const cardHeader = card.components?.find((c: any) => c.type === 'HEADER');
                      const cardBody = card.components?.find((c: any) => c.type === 'BODY');
                      const cardButtons = card.components?.find((c: any) => c.type === 'BUTTONS');
                      const imageSrc = getCardImageSrc(cardIdx, card);

                      return (
                        <div
                          key={cardIdx}
                          className="bg-white rounded-xl shadow-xs border border-gray-200/50 overflow-hidden w-[185px] shrink-0 snap-center flex flex-col"
                        >
                          {/* Card Image */}
                          {cardHeader?.format === 'IMAGE' && imageSrc && (
                            <div className="aspect-video bg-gray-50 border-b border-gray-100 flex items-center justify-center overflow-hidden">
                              <img
                                src={imageSrc}
                                alt={`Card ${cardIdx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          {/* Card Body */}
                          <div className="p-2 text-[10px] leading-normal text-gray-700 break-words flex-1 whitespace-pre-wrap [&>*]:inline">
                            {cardBody?.text ? renderMockupBodyText(cardBody.text) : ''}
                          </div>
                          {/* Card Buttons */}
                          {cardButtons && renderCardButtons(cardButtons)}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              // Empty State Bubble
              <div className="max-w-[85%] bg-white rounded-2xl shadow-xs self-start p-3 border border-white text-center flex flex-col items-center justify-center my-auto mx-auto gap-1">
                <div className="h-8 w-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Send className="h-4 w-4" />
                </div>
                <p className="text-[10px] font-semibold text-gray-700">No template selected</p>
                <p className="text-[8px] text-gray-400 leading-normal">
                  Choose a template in the setup panel to display a live WhatsApp preview mockup.
                </p>
              </div>
            )}

          </div>

          {/* Input Bar Mockup */}
          <div className="bg-[#f0f2f5] p-1.5 flex items-center gap-1.5 border-t border-gray-200 z-10">
            <Smile className="h-4.5 w-4.5 text-gray-500 shrink-0" />
            <div className="flex-1 bg-white h-7.5 px-3 rounded-full flex items-center justify-between border border-gray-200">
              <span className="text-[10px] text-gray-400">Message</span>
              <Paperclip className="h-3.5 w-3.5 text-gray-400 rotate-45" />
            </div>
            <div className="h-7.5 w-7.5 bg-[#128c7e] rounded-full flex items-center justify-center text-white shrink-0 shadow-xs">
              <Mic className="h-3.5 w-3.5" />
            </div>
          </div>

          {/* Home indicator bar */}
          <div className="bg-gray-100 h-4.5 flex justify-center items-center pb-1">
            <div className="w-28 h-1 bg-gray-800 rounded-full" />
          </div>
        </div>
      )}
    </div>
  );
}
