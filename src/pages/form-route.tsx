import React from 'react';
import { Navigate, useParams } from 'react-router-dom';

import { useToast } from '@/hooks/use-toast';
import { fetchVisitType } from '@/utils/api';
import { formKeyForVisit } from '@/utils/visit-form';

import FormPage from './form-page';

/**
 * The form in the address must be the one that belongs to the appointment. A stale or typed link
 * (for example a First Assessment link for a follow-up visit) is redirected to the right form
 * before anything loads, so no draft is created in the wrong slot. If the visit type cannot be
 * read, the form in the address is used as given.
 */
const FormRoute: React.FC = () => {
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

export default FormRoute;
