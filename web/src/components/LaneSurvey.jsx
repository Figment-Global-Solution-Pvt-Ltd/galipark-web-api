import { useState } from 'react';
import { BadgeCheck, Lightbulb, Ruler } from 'lucide-react';
import { api } from '@/api';
import { photoUrl } from '@/api/client';
import { Sheet } from '@/components/ui';
import { useApi } from '@/hooks/useApi';

const KIND = { entrance: 'Entrance', side: 'Side view', night: 'At night', sign: 'Sign', other: 'Other' };

/** What the team found when they walked this lane: "Field verified", width, light, and the photos. Shows nothing if the lane was not surveyed. */
export default function LaneSurvey({ laneId, compact }) {
  const { data } = useApi(() => api.laneSurvey(laneId), [laneId]);
  const [open, setOpen] = useState(null);
  if (!data?.surveyed) return null;
  const { survey, photos } = data;
  const date = new Date(survey.surveyedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className={`lane-survey ${compact ? 'lane-survey-compact' : ''}`}>
      <div className="survey-badge"><BadgeCheck size={16} aria-hidden /> Field verified · {date}</div>
      <div className="survey-facts">
        {survey.widthM ? <span><Ruler size={14} aria-hidden /> {survey.widthM} m wide</span> : null}
        {survey.lit !== 'unsure' ? <span><Lightbulb size={14} aria-hidden /> {survey.lit === 'yes' ? 'Lit at night' : 'Not lit at night'}</span> : null}
        <span>{[survey.fitsCar && 'Cars', survey.fitsBike && 'Bikes'].filter(Boolean).join(' and ') || 'No parking'} fit</span>
      </div>
      {survey.entranceNote && !compact ? <p className="small muted">{survey.entranceNote}</p> : null}
      {photos.length ? (
        <div className="survey-photos">
          {(compact ? photos.slice(0, 3) : photos).map((p) => (
            <button key={p.id} type="button" onClick={() => setOpen(p)} aria-label={`Open photo: ${KIND[p.kind]}`}>
              <img src={photoUrl(p.id)} alt={`${KIND[p.kind]} of the lane`} loading="lazy" />
              <span>{KIND[p.kind]}</span>
            </button>
          ))}
        </div>
      ) : null}
      <Sheet open={!!open} onClose={() => setOpen(null)} label="Lane photo">
        {open ? <img className="survey-big" src={photoUrl(open.id)} alt={`${KIND[open.kind]} of the lane`} /> : null}
      </Sheet>
    </div>
  );
}
