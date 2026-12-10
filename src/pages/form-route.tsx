import React from 'react';
import { Navigate, useParams } from 'react-router-dom';

import { handoffFor } from '@/auth/handoff';
import { useSession } from '@/auth/use-session';
import { useToast } from '@/hooks/use-toast';
import { fetchVisitType } from '@/utils/api';
import { formKeyForVisit } from '@/utils/visit-form';

import FormPage from './form-page';
import Login from './Login';

/**
 * The form in the address must be the one that belongs to the appointment. A stale or typed link
 * (for example a First Assessment link for a follow-up visit) is redirected to the right form
 * before anything loads, so no draft is created in the wrong slot. If the visit type cannot be
 * read, the form in the address is used as given.
 */
const CheckedFormRoute: React.FC = () => {
  const { formKey = '', patientId = '', appointmentId = '' } = useParams();
  const { toast } = useToast();
  const [correctKey, setCorrectKey] = React.useState<string | null | undefined>(undefined);

  React.useEffect(() => {
    let current = true;
    setCorrectKey(undefined);
    fetchVisitType(appointmentId)
      .then((visitType) => current && setCorrectKey(formKeyForVisit(visitType)))
      .catch(() => current && setCorrectKey(null));
    return () => { current = false; };
  }, [appointmentId]);

  const mismatch = !!correctKey && correctKey !== formKey;
  React.useEffect(() => {
    if (!mismatch) return;
    localStorage.setItem('formKey', correctKey!);
    toast({
      title: 'Opened the matching form',
      description: `This appointment is a ${correctKey === 'firstAssessment' ? 'first visit' : 'follow-up'}.`,
    });
  }, [mismatch, correctKey, toast]);

  if (correctKey === undefined) return <div role="status" className="p-6">Checking the visit…</div>;
  if (mismatch) return <Navigate replace to={`/${correctKey}/${patientId}/${appointmentId}`} />;
  return <FormPage />;
};

/**
 * A form opens only for someone who can prove who they are: a clinician who came from the dashboard (a signed
 * link for exactly this patient and appointment) or one who signed in on the home page. Anyone else sees the
 * login, and nothing is looked up for them. The server checks again on every connection.
 */
const FormRoute: React.FC = () => {
  const { patientId, appointmentId } = useParams();
  const session = useSession();
  if (!session && !handoffFor(patientId, appointmentId)) {
    return <Login notice="Sign in to open this form, or open it again from the dashboard." />;
  }
  return <CheckedFormRoute />;
};

export default FormRoute;
