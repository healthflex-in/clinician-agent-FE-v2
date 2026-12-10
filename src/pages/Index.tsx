import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Loader2,
  Calendar,
  Building,
  ArrowRight,
  CheckCircle,
  ClipboardList,
} from 'lucide-react';

import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import formSchemas from '@/schemas/form-schemas';
import { Patient, useAppointments, useCenters, usePatients } from '@/hooks';
import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';

import { logoutRequest } from '@/auth/auth-api';
import { clearSession } from '@/auth/session';
import { useSession } from '@/auth/use-session';

const Index = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const session = useSession();
  const signOut = () => {
    if (session) void logoutRequest(session.token);
    // The next person at this browser starts from a clean home page.
    ['userId', 'appointmentId', 'formKey', 'centerId', 'selectedPatient'].forEach((key) => localStorage.removeItem(key));
    clearSession();
  };

  const [centerId, setCenterId] = React.useState<string>('');
  const [formKey, setFormKey] = React.useState<string>('snc');
  // Locked when the form type was auto-detected from the appointment's visitType.
  const [formTypeLocked, setFormTypeLocked] = React.useState<boolean>(false);
  const [patientId, setPatientId] = React.useState<string>('');
  const [patientName, setPatientName] = React.useState<string>('');
  const [patientSearch, setPatientSearch] = React.useState<string>('');

  const { centers, loadingCenters } = useCenters();
  const { patients, loadingPatients, searchPatients, clearPatients } =
    usePatients(centerId);
  const {
    appointments: events,
    appointmentId,
    loadingAppointments: loadingEvents,
    handleAppointmentChange,
    clearAppointments: clearEvents,
  } = useAppointments(patientId || '');

  // Auto-select the form type from the chosen appointment's visitType and lock it:
  //   FIRST_VISIT -> firstAssessment, FOLLOW_UP -> assessment.
  // If visitType is unknown, leave the dropdown unlocked as a fallback.
  React.useEffect(() => {
    if (!appointmentId || !events?.length) {
      setFormTypeLocked(false);
      return;
    }
    const selected = events.find(
      (e: any) => (e.appointment?._id || e._id) === appointmentId
    );
    const visitType = (selected as any)?.appointment?.visitType;
    if (visitType === 'FIRST_VISIT') {
      setFormKey('firstAssessment');
      setFormTypeLocked(true);
    } else if (visitType === 'FOLLOW_UP') {
      setFormKey('assessment');
      setFormTypeLocked(true);
    } else {
      setFormTypeLocked(false);
    }
  }, [appointmentId, events]);

  React.useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'viewport';
    meta.content =
      'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
    document.getElementsByTagName('head')[0].appendChild(meta);

    const statusBarMeta = document.createElement('meta');
    statusBarMeta.name = 'apple-mobile-web-app-status-bar-style';
    statusBarMeta.content = 'black-translucent';
    document.getElementsByTagName('head')[0].appendChild(statusBarMeta);

    const webAppMeta = document.createElement('meta');
    webAppMeta.name = 'apple-mobile-web-app-capable';
    webAppMeta.content = 'yes';
    document.getElementsByTagName('head')[0].appendChild(webAppMeta);

    return () => {
      document.getElementsByTagName('head')[0].removeChild(meta);
      document.getElementsByTagName('head')[0].removeChild(webAppMeta);
      document.getElementsByTagName('head')[0].removeChild(statusBarMeta);
    };
  }, []);

  React.useEffect(() => {
    const savedFormKey = localStorage.getItem('formKey');
    const savedPatientId = localStorage.getItem('userId');
    const savedCenterId = localStorage.getItem('centerId');
    const savedAppointmentId = localStorage.getItem('appointmentId');

    if (savedCenterId) setCenterId(savedCenterId);

    if (savedCenterId) {
      if (savedPatientId) {
        setPatientId(savedPatientId);
        const savedPatient = localStorage.getItem('selectedPatient');
        if (savedPatient) {
          const parsedPatient = JSON.parse(savedPatient);
          setPatientName(parsedPatient.name);
        }
      }

      if (savedPatientId && savedAppointmentId) {
        if (savedAppointmentId && savedFormKey) {
          setFormKey(savedFormKey);
        }
      }
    }
  }, []);

  React.useEffect(() => {
    if (centerId && patientSearch) {
      const delaySearch = setTimeout(() => {
        searchPatients(patientSearch);
      }, 500);

      return () => clearTimeout(delaySearch);
    }
  }, [centerId, patientSearch, searchPatients]);

  const selectPatient = (patient: Patient) => {
    setPatientId(patient._id);
    setPatientName(
      `${patient.profileData.firstName} ${patient.profileData.lastName}`
    );
    setPatientSearch('');
    clearPatients();
  };

  const handleCenterChange = (newCenterId: string) => {
    setCenterId(newCenterId);
    setPatientId('');
    setPatientName('');
    setPatientSearch('');
    clearPatients();
    clearEvents();
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!centerId) {
      toast({ title: 'Select a center to start', description: 'Choose a center, then select your patient, appointment and form type.', variant: 'destructive' });
      return;
    }
    if (!patientId) {
      toast({ title: 'Select a patient to start', description: 'Search for your patient and select them from the results.', variant: 'destructive' });
      return;
    }
    if (!appointmentId) {
      toast({ title: 'Select an appointment to start', description: loadingEvents ? 'Appointments are loading. Please wait, then select a visit.' : events.length ? 'Choose the visit you want to document from the Appointment dropdown.' : 'No appointments are available for this patient. Check their appointments on the dashboard.', variant: 'destructive' });
      return;
    }
    if (!formKey || !Object.prototype.hasOwnProperty.call(formSchemas, formKey)) {
      toast({ title: 'Select a form type to start', description: 'Choose First Assessment or Assessment for this visit.', variant: 'destructive' });
      return;
    }

    localStorage.setItem('userId', patientId);
    localStorage.setItem('appointmentId', appointmentId);
    localStorage.setItem('formKey', formKey);
    localStorage.setItem('centerId', centerId);
    localStorage.setItem('selectedPatient', JSON.stringify({ id: patientId, name: patientName }));

    navigate(`/${formKey}/${patientId}/${appointmentId}`);
  };

  const getProgressStep = () => {
    if (!centerId) return 1;
    if (!patientId) return 2;
    if (!appointmentId) return 3;
    return 4;
  };

  const steps = ['Center', 'Patient', 'Appointment', 'Form'];

  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-stance-steel"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
    >

      {/* The navy bar, the same as on the session screen */}
      <header className="relative z-0 shrink-0 bg-stance-steel pb-3">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pt-3 sm:px-5">
          <img src="/logo-white.png" alt="Stance Health" className="h-6 w-auto sm:h-7" />
          <div className="h-5 w-px bg-white/15" aria-hidden="true" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60">Clinician Agent</span>
          <div className="ml-auto flex min-w-0 items-center gap-2.5 sm:gap-3">
            {session && <span className="hidden min-w-0 truncate text-xs text-white/50 sm:inline sm:max-w-[16rem]">{session.user.email}</span>}
            <button
              type="button"
              onClick={signOut}
              className="h-9 shrink-0 rounded-lg border border-white/15 px-3 text-xs font-medium text-white/70 transition-colors hover:bg-white/10 active:bg-white/15"
            >
              Sign out
            </button>
          </div>
        </div>

        {/* Where you are: Center, Patient, Appointment, Form */}
        <ol className="mx-auto mt-3 flex max-w-5xl gap-1 px-4 sm:px-5" aria-label="Progress">
          {steps.map((step, i) => {
            const stepNum = i + 1;
            const isActive = stepNum === getProgressStep();
            const isDone = stepNum < getProgressStep();
            return (
              <li key={step} className="flex min-w-0 flex-1 flex-col items-start gap-1" aria-current={isActive ? 'step' : undefined}>
                <div className={`h-[3px] w-full rounded-full transition-all duration-500 ${isDone ? 'bg-stance-neon' : isActive ? 'bg-stance-neon/60' : 'bg-white/10'}`} />
                <span className={`max-w-full truncate text-[8px] font-bold min-[360px]:text-[9px] uppercase tracking-normal transition-colors min-[360px]:tracking-wide sm:text-[10px] sm:tracking-widest ${isDone || isActive ? 'text-stance-neon/70' : 'text-white/30'}`}>
                  {step}
                </span>
              </li>
            );
          })}
        </ol>
      </header>

      {/* The session screen's panel: a straight edge under the bar and the soft pastel waves behind the form */}
      <main className="stance-panel flex min-h-0 flex-1 flex-col">
        <div
          className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 pt-6 sm:px-6 sm:pt-10 md:max-w-lg"
          style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        >

          {/* Page heading */}
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-xl font-semibold tracking-tight text-stance-steel sm:text-2xl">
              Start a Session
            </h1>
            <p className="text-sm leading-relaxed text-stance-steel/55 sm:text-[14px]">
              Select center, patient and appointment to begin
            </p>
          </div>

          <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">

            {/* Center */}
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-stance-steel/50">
                <Building className="h-3 w-3" /> Center
              </label>
              <Select value={centerId} onValueChange={handleCenterChange}>
                <SelectTrigger className="h-12 bg-white border border-stance-steel/10 rounded-2xl text-stance-steel/80 text-base sm:text-sm shadow-sm focus:ring-1 focus:ring-stance-steel/20">
                  <SelectValue placeholder="Select a center" />
                </SelectTrigger>
                <SelectContent>
                  {loadingCenters ? (
                    <div className="flex items-center gap-2 p-3">
                      <Loader2 className="h-4 w-4 animate-spin text-stance-steel/40" />
                      <span className="text-sm text-stance-steel/50">Loading centers...</span>
                    </div>
                  ) : (
                    centers.map((center) => (
                      <SelectItem key={center._id} value={center._id} className="text-base sm:text-sm">{center.name}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Patient */}
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-stance-steel/50">
                <User className="h-3 w-3" /> Patient
              </label>
              <div className="relative">
                <Input
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search by name..."
                  disabled={!centerId}
                  className="h-12 bg-white border border-stance-steel/10 rounded-2xl text-stance-steel/80 text-base sm:text-sm placeholder:text-stance-steel/30 shadow-sm focus-visible:ring-1 focus-visible:ring-stance-steel/20 disabled:opacity-40"
                />
                {loadingPatients && <Loader2 className="absolute right-4 top-3.5 h-4 w-4 animate-spin text-stance-steel/30" />}
              </div>
              {patients.length > 0 && (
                <div className="bg-white border border-stance-steel/10 rounded-2xl overflow-hidden max-h-44 overflow-y-auto shadow-lg">
                  {patients.map((patient) => (
                    <div
                      key={patient._id}
                      onClick={() => selectPatient(patient)}
                      className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-stance-steel/5 px-4 py-3 text-base transition-colors last:border-0 hover:bg-stance-steel/5 active:bg-stance-steel/10 sm:text-sm"
                    >
                      <div className="h-7 w-7 rounded-full bg-stance-neon/15 border border-stance-neon/20 flex items-center justify-center flex-shrink-0">
                        <User className="h-3.5 w-3.5 text-stance-steel/60" />
                      </div>
                      <span className="text-stance-steel/80 font-medium">
                        {patient.profileData.firstName} {patient.profileData.lastName}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {patientId && patientName && (
                <div className="px-4 py-3 bg-stance-neon/8 border border-stance-neon/25 rounded-2xl flex justify-between items-center">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="h-4 w-4 text-stance-steel/70" />
                    <span className="text-sm font-semibold text-stance-steel">{patientName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setPatientId(''); setPatientName(''); }}
                    className="text-[11px] font-semibold text-stance-steel/40 hover:text-stance-steel/70 transition-colors"
                  >
                    Change
                  </button>
                </div>
              )}
            </div>

            {/* Appointment */}
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-stance-steel/50">
                <Calendar className="h-3 w-3" /> Appointment
                {loadingEvents && <Loader2 className="h-3 w-3 animate-spin text-stance-steel/30" />}
              </label>
              <Select value={appointmentId} onValueChange={handleAppointmentChange} disabled={!patientId || loadingEvents}>
                <SelectTrigger className="h-12 bg-white border border-stance-steel/10 rounded-2xl text-stance-steel/80 text-base sm:text-sm shadow-sm focus:ring-1 focus:ring-stance-steel/20 disabled:opacity-40">
                  <SelectValue placeholder={loadingEvents ? 'Loading...' : 'Select an appointment'} />
                </SelectTrigger>
                <SelectContent>
                  {loadingEvents ? (
                    <div className="flex items-center gap-2 p-3">
                      <Loader2 className="h-4 w-4 animate-spin text-stance-steel/40" />
                      <span className="text-sm text-stance-steel/50">Loading...</span>
                    </div>
                  ) : events.length > 0 ? (
                    events.map((event) => {
                      const vt = event.appointment?.visitType;
                      const vtLabel = vt === 'FIRST_VISIT' ? 'First Assessment' : vt === 'FOLLOW_UP' ? 'Follow-up' : null;
                      return (
                        <SelectItem key={event._id} value={event.appointment?._id || event._id} className="text-sm">
                          <span>{`#${event.appointment?.seqNo || 'N/A'} – ${new Date(event.appointment?.event?.startTime).toLocaleDateString()}`}</span>
                          {vtLabel && <span className="ml-2 text-[10px] font-semibold text-stance-steel/40 uppercase tracking-wide">{vtLabel}</span>}
                        </SelectItem>
                      );
                    })
                  ) : (
                    <div className="p-3 text-sm text-stance-steel/40 text-center">No appointments found</div>
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Form Type */}
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-stance-steel/50">
                <ClipboardList className="h-3 w-3" /> Form Type
              </label>
              {formTypeLocked ? (
                <div className="flex h-12 items-center justify-between rounded-2xl border border-stance-steel/10 bg-white px-4 shadow-sm">
                  <span className="text-base font-semibold text-stance-steel/80 sm:text-sm">
                    {formKey === 'firstAssessment' ? 'First Assessment' : formKey === 'assessment' ? 'Follow-up Assessment' : formKey.charAt(0).toUpperCase() + formKey.slice(1)}
                  </span>
                  <span className="text-[10px] font-semibold text-stance-steel/35 uppercase tracking-wide">Auto-detected</span>
                </div>
              ) : (
                <Select value={Object.prototype.hasOwnProperty.call(formSchemas, formKey) ? formKey : ''} onValueChange={setFormKey} disabled={!appointmentId}>
                  <SelectTrigger className="h-12 bg-white border border-stance-steel/10 rounded-2xl text-stance-steel/80 text-base sm:text-sm shadow-sm focus:ring-1 focus:ring-stance-steel/20 disabled:opacity-40">
                    <SelectValue placeholder="Select a form type" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(formSchemas).map((key) => (
                      <SelectItem key={key} value={key} className="text-sm">
                        {key.charAt(0).toUpperCase() + key.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* CTA — neon background, steel text, matching customer-agent-fe */}
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-stance-neon text-stance-steel font-semibold text-[14px] rounded-2xl px-6 py-3.5 hover:bg-stance-neon/90 sm:py-4 active:scale-[0.98] transition-all duration-150 shadow-[0_4px_24px_rgba(221,254,113,0.25)] mt-2"
            >
              Start Session
              <ArrowRight className="h-4 w-4" strokeWidth={2.5} />
            </button>

          </form>

          <p className="pb-2 text-center text-[11px] text-stance-steel/40">
            Stance Health · Clinician Portal
          </p>

        </div>
      </main>
    </div>
  );
};

export default Index;
