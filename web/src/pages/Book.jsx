import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Bell, Bike, CarFront, ChevronRight, EyeOff, Flag, Footprints, Navigation, Plus, QrCode, ShieldCheck } from 'lucide-react';
import LaneMap, { LaneLegend } from '@/components/LaneMap';
import ConfirmFree from '@/components/ConfirmFree';
import SuggestPhoto from '@/components/SuggestPhoto';
import ReportSheet from '@/components/ReportSheet';
import VehicleForm from '@/components/VehicleForm';
import LaneSurvey from '@/components/LaneSurvey';
import { Button, Card, Chip, Fresh, Segmented, StatusPill } from '@/components/ui';
import VehicleIcon from '@/components/VehicleIcon';
import Plate from '@/components/Plate';
import { extractCode } from '@/data/seed';
import { calcFee, fmtClock, fmtMinutes, fmtTime, rupee } from '@/lib/format';
import { warnMs } from '@/lib/status';
import { MAX_VEHICLES, useCatalog, useNow, useSlotState, useStore, useT } from '@/store/AppStore';

const DURATIONS = [30, 60, 120, 180, 240, 1]; // 1 = the one-minute demo option

/**
 * The booking page, built like a metro or cinema seat map:
 *   1. pick a bay on the lane   2. pick your vehicle   3. pick how long   4. confirm.
 * Opening /book/GP-SIT-014 (what a QR sticker does) jumps straight to that bay.
 */
export default function Book() {
  const t = useT();
  const now = useNow();
  const navigate = useNavigate();
  const { slotId } = useParams();
  const { slots, vehicles, mine, actions } = useStore();
  const { areas, lanes: allLanes, laneOf, areaOf } = useCatalog();
  const stateOf = useSlotState();

  const slot = slots.find((s) => s.id === slotId);
  const [areaId, setAreaId] = useState(slot?.areaId ?? 'sitabuldi');
  const [vehicleType, setVehicleType] = useState(slot?.vehicle ?? 'car') // cars first;
  const [vehicleId, setVehicleId] = useState(null);
  const [durationMin, setDurationMin] = useState(60);
  const [reportOpen, setReportOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [busy, setBusy] = useState(false);
  const [laneId, setLaneId] = useState(null);

  // when the slot in the address changes (QR scan, list tap), follow it
  useEffect(() => {
    if (slot) {
      setAreaId(slot.areaId);
      setVehicleType(slot.vehicle);
    }
  }, [slot?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // a vehicle that is parked right now -> its running session (so we can open the timer screen)
  const parkedSession = (v) => mine.find((m) => m.status === 'active' && m.vehicleId === v.id);
  const canUse = (v) => v.type === vehicleType && !parkedSession(v);

  // keep a sensible vehicle selected
  useEffect(() => {
    const current = vehicles.find((v) => v.id === vehicleId);
    if (!current || !canUse(current)) setVehicleId(vehicles.find(canUse)?.id ?? null);
  }, [vehicles.length, vehicleType, mine.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const lanes = useMemo(
    () => allLanes.filter((l) => l.areaId === areaId).filter((l) => slots.some((s) => s.laneId === l.id && s.vehicle === vehicleType)),
    [allLanes, areaId, vehicleType, slots],
  );

  // the lane on screen: the one picked, else the lane of the chosen bay, else the lane with the most free bays
  const shownLane = useMemo(() => {
    const free = (l) => slots.filter((s) => s.laneId === l.id && s.vehicle === vehicleType && stateOf(s).status === 'free').length;
    return (
      lanes.find((l) => l.id === laneId) ??
      lanes.find((l) => l.id === slot?.laneId) ??
      [...lanes].sort((a, b) => free(b) - free(a))[0]
    );
  }, [lanes, laneId, slot?.laneId, slots, vehicleType, stateOf]);

  const pickBay = (bay, state) => {
    if (state.status !== 'free') {
      actions.showToast(state.status === 'stand' ? t('standHeldNote') : t('takenUntil', { time: fmtTime(state.until ?? now) }), 'warn');
      return;
    }
    navigate(`/book/${bay.id}`, { replace: true });
  };

  const findCode = (event) => {
    event.preventDefault();
    const wanted = extractCode(code);
    if (slots.some((s) => s.id === wanted)) navigate(`/book/${wanted}`);
    else setCodeError(t('codeNotFound'));
  };

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  // on a lane shared with an auto stand a stay has a limit
  const stayLimit = slot?.stand?.maxStayMin ?? null;
  const durations = !stayLimit ? DURATIONS : [...new Set([...DURATIONS.filter((d) => d === 1 || d <= stayLimit), ...(stayLimit < 60 ? [stayLimit] : [])])];
  useEffect(() => {
    if (stayLimit && durationMin > stayLimit) setDurationMin(stayLimit);
  }, [stayLimit, durationMin]);
  const state = slot ? stateOf(slot) : null;
  const stillFree = state?.status === 'free';
  const lane = laneOf(slot);
  const fee = slot ? calcFee(slot.pricePerHour, durationMin) : 0;
  const endsAt = now + durationMin * 60000;
  const remindMin = Math.round(warnMs({ startedAt: now, endsAt }) / 60000);
  const wrongType = slot && slot.vehicle !== vehicleType;
  const ready = slot && stillFree && vehicle && !wrongType && !busy;

  const confirm = async () => {
    setBusy(true);
    try {
      const session = await actions.startSession({ slot, vehicle, durationMin });
      navigate(`/session/${session.id}${session.fee > 0 ? '?pay=1' : ''}`, { replace: true });
    } catch (err) {
      actions.fail(err); // for example "Someone just took this slot"
      actions.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page book-page">
      <div className="page-header">
        <div>
          <h1>{t('bookSlot')}</h1>
          <p className="muted">{t('pickBayHint')}</p>
        </div>
        <form className="code-form" onSubmit={findCode}>
          <input value={code} onChange={(e) => { setCode(e.target.value); setCodeError(''); }} placeholder="GP-SIT-014" aria-label={t('enterCode')} />
          <Button type="submit" variant="light" small>{t('goToSlot')}</Button>
          <Button variant="orange" small icon={QrCode} to="/scan">{t('tabScan')}</Button>
        </form>
      </div>
      {codeError ? <p className="form-error">{codeError}</p> : null}
      {slotId && !slot ? <p className="form-error">{t('slotNotFound')}: {slotId}</p> : null}

      <div className="book-grid">
        {/* ---------- left: choose the bay ---------- */}
        <Card className="book-map">
            <div className="step-title"><span className="step-num">1</span>{t('pickBay')}</div>
            <div className="chips chips-scroll">
              {areas.map((a) => <Chip key={a.id} selected={a.id === areaId} onClick={() => setAreaId(a.id)}>{a.name}</Chip>)}
            </div>
            <Segmented
              value={vehicleType}
              onChange={setVehicleType}
              options={[
                { key: 'car', label: t('car'), icon: CarFront },
                { key: 'bike', label: t('bike'), icon: Bike },
              ]}
            />
            {/* one lane at a time keeps the page short on a phone */}
            {lanes.length > 1 ? (
              <div className="chips chips-scroll">
                {lanes.map((l) => {
                  const n = slots.filter((s) => s.laneId === l.id && s.vehicle === vehicleType && stateOf(s).status === 'free').length;
                  return <Chip key={l.id} selected={l.id === shownLane?.id} onClick={() => setLaneId(l.id)}>{`${l.name} · ${n}`}</Chip>;
                })}
              </div>
            ) : null}
            <div className="stack lanes">
              {lanes.length === 0 ? <p className="muted">{t('noSlotsBody')}</p> : null}
              {(shownLane ? [shownLane] : []).map((l) => {
                const bays = slots.filter((s) => s.laneId === l.id && s.vehicle === vehicleType);
                const freeCount = bays.filter((b) => stateOf(b).status === 'free').length;
                return (
                  <div key={l.id}>
                    <div className="lane-head">
                      <div>
                        <strong>{l.name}</strong>
                        <span className="muted small"> · {l.hint}</span>
                      </div>
                      <span className="small"><b className="free-text">{t('freeCount', { n: freeCount })}</b> · {l.kind === 'private' ? t('private') : t('public')}</span>
                    </div>
                    <LaneMap bays={bays} stateOf={stateOf} selectedId={slot?.id} onPick={pickBay} />
                  </div>
                );
              })}
            </div>
            <LaneLegend bays={slots.filter((s) => s.laneId === shownLane?.id)} />
        </Card>

        {/* ---------- right: vehicle, time, confirm (on phones it comes right after the map) ---------- */}
        <aside className="book-right">
          <Card className="sticky-card">
            <div className="step-title"><span className="step-num">2</span>{t('selectVehicle')}</div>
            <div className="stack">
              {vehicles.map((v) => {
                const wrong = v.type !== vehicleType;
                const parked = parkedSession(v);
                // a parked vehicle cannot be booked again: tapping it opens its running parking (timer, extend, exit)
                if (parked) {
                  const where = slots.find((x) => x.id === parked.slotId);
                  const left = parked.endsAt - now;
                  return (
                    <button key={v.id} type="button" className="vehicle-row vehicle-parked" onClick={() => navigate(`/session/${parked.id}`)}>
                      <VehicleIcon type={v.type} />
                      <span className="grow">
                        <Plate number={v.number} size="sm" />
                        <small><b>{t('parkedNow')}</b> · {t('bay', { n: where?.label ?? '' })} · {left > 0 ? fmtClock(left) : t('timeOver')}</small>
                      </span>
                      <span className="vehicle-go">{t('viewSession')} <ChevronRight size={16} aria-hidden /></span>
                    </button>
                  );
                }
                return (
                  <button key={v.id} type="button" disabled={wrong} className={`vehicle-row ${v.id === vehicleId ? 'vehicle-on' : ''}`} onClick={() => setVehicleId(v.id)}>
                    <VehicleIcon type={v.type} />
                    <span>
                      <Plate number={v.number} size="sm" />
                      <small className="muted">{wrong ? t(vehicleType === 'car' ? 'carSlotOnly' : 'bikeSlotOnly') : v.nickname}</small>
                    </span>
                  </button>
                );
              })}
              {vehicles.length === 0 || adding ? (
                <div className="inline-form">
                  <p className="muted small">{t('vehicleFor', { type: t(vehicleType).toLowerCase() })}</p>
                  <VehicleForm key={vehicleType} defaultType={vehicleType} lockType submitLabel={t('saveVehicle')} onSaved={(id) => { setVehicleId(id); setAdding(false); }} />
                </div>
              ) : vehicles.length < MAX_VEHICLES ? (
                <button type="button" className="add-row" onClick={() => setAdding(true)}><Plus size={20} aria-hidden />{t('addVehicle')}</button>
              ) : null}
            </div>

            <div className="step-title"><span className="step-num">3</span>{t('howLong')}</div>
            <div className="durations">
              {durations.map((d) => (
                <button key={d} type="button" className={`duration ${d === durationMin ? 'duration-on' : ''}`} onClick={() => setDurationMin(d)}>
                  <strong>{d === 1 ? t('demoOneMin') : fmtMinutes(d)}</strong>
                  {slot && slot.pricePerHour > 0 && d !== 1 ? <small>{rupee(calcFee(slot.pricePerHour, d))}</small> : null}
                </button>
              ))}
            </div>

            {stayLimit ? <p className="stand-warn">{t('standLimitNote', { n: stayLimit })}</p> : null}

            <div className="step-title"><span className="step-num">4</span>{t('bookingSummary')}</div>
            {slot ? (
              <dl className="summary">
                <div><dt>{t('yourBay')}</dt><dd>{`${t('bay', { n: slot.label })}, ${lane?.name}`}</dd></div>
                <div><dt>{t('starts')}</dt><dd>{t('now')}</dd></div>
                <div><dt>{t('endsAt')}</dt><dd>{fmtTime(endsAt)}</dd></div>
                <div className="summary-total"><dt>{t('fee')}</dt><dd>{fee > 0 ? rupee(fee) : t('freeOfCost')}</dd></div>
              </dl>
            ) : (
              <p className="muted">{t('noBaySelected')}</p>
            )}
            <p className="note-line"><Bell size={16} aria-hidden /> {t('remindNote', { n: remindMin })}</p>
            <p className="note-line note-privacy"><EyeOff size={16} aria-hidden /> {t('privacyNote')}</p>
            {slot && !stillFree ? <p className="form-error">{t(state.status === 'stand' ? 'standHeldNote' : 'justTaken')}</p> : null}
            {wrongType ? <p className="form-error">{t(slot.vehicle === 'car' ? 'carSlotOnly' : 'bikeSlotOnly')}</p> : null}

            <Button variant="orange" block disabled={!ready} onClick={confirm}>
              {fee > 0 ? t('confirmPay', { amt: rupee(fee) }) : t('confirmPark')}
            </Button>

          </Card>
        </aside>

        {/* ---------- bay details ---------- */}
        {slot ? (
            <Card className="book-detail">
              <div className="slot-detail-head">
                <div className="slot-icon slot-icon-big"><VehicleIcon type={slot.vehicle} size={28} /></div>
                <div>
                  <h2>{`${t('bay', { n: slot.label })}, ${lane?.name}`}</h2>
                  <p className="muted small">{areaOf(slot)?.name} · <Footprints size={13} aria-hidden /> {t('walkMin', { n: slot.walkMin })} · {slot.distanceM} m</p>
                </div>
                <StatusPill status={state.status} probably={state.probably} />
              </div>
              {state.status === 'full' ? <p className="full-note">{t('fullByLine', { who: state.keeper || t('fullByAnon'), time: fmtTime(state.until) })}</p> : null}
              <Fresh at={slot.updatedAt} className="fresh-block" />
              {slot.stand ? (
                <p className="stand-warn">{t('standAutosHere', { n: slot.stand.autosHere, total: slot.stand.autosTotal })} · <Link to={`/stand?lane=${slot.laneId}`}>{t('standOpenPage')}</Link></p>
              ) : null}
              <div className="verified">
                <ShieldCheck size={20} aria-hidden />
                <div>
                  <strong>{slot.kind === 'private' ? t('verifiedPrivate', { host: lane?.host ?? '' }) : t('verifiedPublic')}</strong>
                  <p className="small muted">{slot.kind === 'private' ? t('verifiedPrivateBody') : t('verifiedPublicBody')}</p>
                </div>
              </div>
              {lane?.surveyed ? <LaneSurvey laneId={lane.id} /> : null}
              <ConfirmFree slot={slot} state={state} />
              {lane ? <SuggestPhoto laneId={lane.id} /> : null}
              <dl className="facts">
                <div><dt>{t('openHours')}</dt><dd>{slot.hours}</dd></div>
                <div><dt>{t('price')}</dt><dd>{slot.pricePerHour > 0 ? `${rupee(slot.pricePerHour)}${t('perHour')}` : t('freeOfCost')}</dd></div>
              </dl>
              <h3>{t('rules')}</h3>
              <ul className="rules">{slot.rules.map((r) => <li key={r}>{r}</li>)}</ul>
              <div className="row gap wrap">
                <Button variant="light" small icon={Navigation} href={`https://www.google.com/maps/search/?api=1&query=${slot.lat},${slot.lng}`} target="_blank" rel="noreferrer">{t('navigate')}</Button>
                <Button variant="ghost" small icon={Flag} onClick={() => setReportOpen(true)}>{t('report')}</Button>
              </div>
            </Card>
        ) : null}
      </div>

      <ReportSheet open={reportOpen} slotId={slot?.id} onClose={() => setReportOpen(false)} />
    </div>
  );
}
