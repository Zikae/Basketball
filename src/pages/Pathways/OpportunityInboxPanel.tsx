import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Scale,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { OpportunityOffer, PathwayEcosystemState } from '../../types/pathways';
import { validateOfferAcceptance } from '../../engine/pathways/pathwayValidator';

interface OpportunityInboxPanelProps {
  state: PathwayEcosystemState;
  highlightedOfferId?: string | null;
  onRespondOffer: (offerId: string, decision: 'Accept' | 'Reject' | 'Negotiate') => void;
}

export const OpportunityInboxPanel: React.FC<OpportunityInboxPanelProps> = ({
  state,
  highlightedOfferId,
  onRespondOffer,
}) => {
  const [statusFilter, setStatusFilter] = useState<'OPEN' | 'ALL' | 'CLOSED'>('OPEN');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [confirmOffer, setConfirmOffer] = useState<OpportunityOffer | null>(null);

  const elig = state.eligibility[state.userPlayerId];
  const userAffs = state.affiliations[state.userPlayerId] ?? [];

  const filteredOffers = useMemo(() => {
    return state.offers.filter((o) => {
      const isExpired = o.status === 'Expired' || o.expiresDate < state.currentDate;
      const isOpen =
        !isExpired &&
        (o.status === 'New' || o.status === 'Viewed' || o.status === 'Interested' || o.status === 'Negotiating');
      if (statusFilter === 'OPEN') return isOpen;
      if (statusFilter === 'CLOSED') return !isOpen;
      return true;
    });
  }, [state.offers, state.currentDate, statusFilter]);

  const compareOffers = useMemo(
    () => state.offers.filter((o) => compareIds.includes(o.id)).slice(0, 3),
    [state.offers, compareIds],
  );

  const toggleCompare = (offerId: string) => {
    setCompareIds((prev) =>
      prev.includes(offerId)
        ? prev.filter((id) => id !== offerId)
        : prev.length >= 3
        ? [...prev.slice(1), offerId]
        : [...prev, offerId],
    );
  };

  return (
    <div className="space-y-6">
      {/* Filter Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D1017] border border-white/10 rounded-xl px-4 py-3">
        <div className="flex items-center gap-2">
          {(['OPEN', 'ALL', 'CLOSED'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                statusFilter === tab
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-300 border border-white/10 hover:bg-zinc-800'
              }`}
            >
              {tab === 'OPEN' ? 'Open Offers' : tab === 'ALL' ? `All (${state.offers.length})` : 'Resolved / Expired'}
            </button>
          ))}
        </div>
        <div className="text-xs text-zinc-400">
          Current Date: <span className="font-mono text-zinc-200">{state.currentDate}</span> · Select up to 3 offers to compare side-by-side.
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      {compareOffers.length >= 2 && (
        <div className="bg-[#0D1017] border border-sky-400/40 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-sky-400" />
              Side-by-Side Offer Comparison ({compareOffers.length} selected)
            </h4>
            <button
              onClick={() => setCompareIds([])}
              className="text-xs text-zinc-400 hover:text-white"
            >
              Clear Comparison
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-white/10 text-zinc-400">
                  <th className="py-2 pr-3 w-40">Evaluation Factor</th>
                  {compareOffers.map((o) => (
                    <th key={o.id} className="py-2 px-3 text-white font-semibold">
                      {o.organizationName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-zinc-200">
                <tr>
                  <td className="py-2 pr-3 text-zinc-400">Level & Contract</td>
                  {compareOffers.map((o) => (
                    <td key={o.id} className="py-2 px-3">{o.level.replace(/_/g, ' ')} · {o.contractStatus}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-zinc-400">Compensation / Aid</td>
                  {compareOffers.map((o) => (
                    <td key={o.id} className="py-2 px-3 text-amber-300">{o.compensationLabel}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-zinc-400">Projected Role & MPG</td>
                  {compareOffers.map((o) => (
                    <td key={o.id} className="py-2 px-3">{o.expectedRole} ({o.projectedMinutes} MPG)</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-zinc-400">Coach / Dev / Comp</td>
                  {compareOffers.map((o) => (
                    <td key={o.id} className="py-2 px-3 font-mono">
                      {o.coachingQuality} / {o.developmentQuality} / {o.competitionQuality}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-zinc-400">Roster Risk & Promo %</td>
                  {compareOffers.map((o) => (
                    <td key={o.id} className="py-2 px-3">
                      {o.rosterCompetitionRisk} Risk · <span className="text-emerald-400">{o.promotionProbabilityPct}%</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-zinc-400">Eligibility Impact</td>
                  {compareOffers.map((o) => (
                    <td key={o.id} className="py-2 px-3 text-zinc-400">{o.eligibilityConsequence}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Offer Cards */}
      {filteredOffers.length === 0 ? (
        <div className="bg-[#0D1017] border border-dashed border-white/15 rounded-xl p-8 text-center">
          <Clock className="w-6 h-6 text-zinc-500 mx-auto mb-2" />
          <div className="text-sm font-semibold text-zinc-200">No Offers Matching This Filter</div>
          <p className="text-xs text-zinc-400 mt-1">
            Simulate your current season, attend an eligible showcase/tryout, or run Summer League to generate new offers.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredOffers.map((offer) => {
            const check = validateOfferAcceptance(offer, elig, userAffs, state.currentDate, true);
            const isHighlighted = highlightedOfferId === offer.id;
            const isCompared = compareIds.includes(offer.id);
            const isExpired = offer.status === 'Expired' || offer.expiresDate < state.currentDate;
            const isOpen =
              !isExpired &&
              (offer.status === 'New' || offer.status === 'Viewed' || offer.status === 'Interested' || offer.status === 'Negotiating');

            return (
              <div
                key={offer.id}
                className={`bg-[#0D1017] border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                  isHighlighted
                    ? 'border-sky-400 ring-1 ring-sky-400/50'
                    : isExpired
                    ? 'border-zinc-800 opacity-70'
                    : 'border-white/10'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                        {offer.category.replace(/_/g, ' ')} · {offer.level.replace(/_/g, ' ')}
                      </div>
                      <h4 className="text-base font-bold text-white mt-0.5">{offer.organizationName}</h4>
                      <div className="text-xs text-zinc-400">
                        {offer.competitionName} · {offer.locationLabel}
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-mono shrink-0">
                      <div className={isExpired ? 'text-rose-400' : 'text-zinc-300'}>
                        {isExpired ? 'Expired' : offer.status}
                      </div>
                      <div className="text-zinc-500">Due {offer.expiresDate}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-2.5">
                      <div className="text-[10px] text-zinc-500 uppercase">Projected Role</div>
                      <div className="font-semibold text-white mt-0.5">{offer.expectedRole}</div>
                      <div className="text-[11px] text-amber-300">{offer.projectedMinutes} MPG</div>
                    </div>
                    <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-2.5">
                      <div className="text-[10px] text-zinc-500 uppercase">Coach / Dev</div>
                      <div className="font-semibold text-emerald-400 mt-0.5">
                        {offer.coachingQuality} / {offer.developmentQuality}
                      </div>
                      <div className="text-[11px] text-zinc-400">Comp {offer.competitionQuality}</div>
                    </div>
                    <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-2.5">
                      <div className="text-[10px] text-zinc-500 uppercase">Promo Chance</div>
                      <div className="font-semibold text-sky-300 mt-0.5">{offer.promotionProbabilityPct}%</div>
                      <div className="text-[11px] text-zinc-400">{offer.rosterCompetitionRisk} Risk</div>
                    </div>
                  </div>

                  <div className="text-xs bg-zinc-900/60 border border-white/5 rounded-lg p-3 space-y-1">
                    <div className="font-semibold text-amber-200">{offer.compensationLabel}</div>
                    <div className="text-zinc-400">
                      {offer.lengthLabel} · <span className="text-zinc-300">{offer.eligibilityConsequence}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="text-emerald-300/90">
                      <span className="font-semibold text-emerald-400">Upside:</span> {offer.advantages.join(' · ')}
                    </div>
                    <div className="text-rose-300/90">
                      <span className="font-semibold text-rose-400">Trade-offs:</span> {offer.risks.join(' · ')}
                    </div>
                  </div>

                  {check.hasConflict && isOpen && (
                    <div className="flex items-start gap-2 text-xs bg-rose-500/10 border border-rose-500/30 rounded-lg p-2.5 text-rose-300">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{check.message}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                  <button
                    onClick={() => toggleCompare(offer.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                      isCompared
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-300'
                        : 'bg-zinc-900 border-white/10 text-zinc-300 hover:text-white'
                    }`}
                  >
                    {isCompared ? 'In Comparison' : 'Compare'}
                  </button>

                  {isOpen ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onRespondOffer(offer.id, 'Reject')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-300 hover:text-rose-300"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                      <button
                        onClick={() => onRespondOffer(offer.id, 'Negotiate')}
                        disabled={offer.status === 'Negotiating'}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 border border-white/15 text-amber-300 hover:bg-zinc-700 disabled:opacity-40"
                      >
                        {offer.status === 'Negotiating' ? 'Negotiated' : 'Negotiate Role'}
                      </button>
                      <button
                        disabled={check.hasConflict}
                        onClick={() => setConfirmOffer(offer)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Accept Offer
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-mono text-zinc-500">Status: {offer.status}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal for Irreversible Career Transitions */}
      {confirmOffer && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#0D1017] border border-white/15 rounded-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center gap-2 text-amber-400">
              <AlertTriangle className="w-5 h-5" />
              <h4 className="text-base font-bold text-white">Confirm Pathway Transition</h4>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              You are about to commit to <span className="font-semibold text-white">{confirmOffer.organizationName}</span> (
              {confirmOffer.level.replace(/_/g, ' ')}) under <span className="text-amber-300">{confirmOffer.contractStatus}</span> terms.
              Your permanent player ID and all prior competition statistics remain preserved, and eligibility changes take effect immediately.
            </p>
            <div className="bg-zinc-900/80 border border-white/10 rounded-lg p-3 text-xs text-zinc-300">
              {confirmOffer.eligibilityConsequence}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmOffer(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-300"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onRespondOffer(confirmOffer.id, 'Accept');
                  setConfirmOffer(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
              >
                Confirm & Sign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
