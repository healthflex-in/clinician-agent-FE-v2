const formSchemas = {
  // First Assessment Form
  // Field set and order agreed for the clinician UI. Field names follow the dashboard
  // (chiefComplaints, clientHistory, nprs, ...). Text fields only, so the AI can write into them.
  firstAssessment: {
    clinicalDetails: {
      chiefComplaints: '',
      clientHistory: '',
      nprs: '', // Pain score 0–10, text so the AI can fill it
    },
    subjectiveAssessment: {
      assessment: '',
    },
    objectiveAssessment: {
      tests: [
        {
          testName: '',
          unitName: '',
          value: '',
          dataType: '',
          left: '',
          right: '',
          comments: '',
        },
      ],
    },
    patientGoals: {
      shortTermGoals: [
        {
          goal: '',
          targetDate: '',
        },
      ],
      longTermGoals: [
        {
          goal: '',
          targetDate: '',
        },
      ],
    },
    provisionalDiagnosis: {
      diagnosis: '',
    },
    recommendations: [
      {
        sessionType: '',
        frequency: null, // DAILY | WEEKLY | MONTHLY | ONE_TIME, blank until chosen
        sessionCount: null, // number, blank until entered
      },
    ],
    advice: {
      advice: '',
    },
    doctorsNote: '', // Clinical notes for the treating clinician
  },

  // SNC Form
  // snc: {
  //   advice: '',
  //   plans: [
  //     {
  //       exercise: '',
  //       comments: '',
  //       sets: [
  //         {
  //           repetitions: 0,
  //           load: '',
  //           unit: '',
  //         },
  //       ],
  //       duration: {
  //         value: 0,
  //         unit: '',
  //       },
  //     },
  //   ],
  // },

  // Physio Form
  // physio: {
  //   tests: [
  //     {
  //       testName: '',
  //       unitName: '',
  //       value: 0,
  //       left: 0,
  //       right: 0,
  //       comments: '',
  //     },
  //   ],
  // },

  // Follow-up Assessment Form
  // Same field set and order as the dashboard's follow-up report. The dashboard keeps one advice
  // text for a follow-up, inside the plan. Objective rows match the first assessment, with results
  // held as text; they become the dashboard's typed numbers and Positive/Negative fields on save.
  assessment: {
    plan: {
      advice: '',
      plans: [
        {
          exercise: '',
          duration: {
            value: 0,
            unit: '',
          },
          comments: '',
          // Two blank sets to start; the form adds more when the doctor mentions more.
          set: [
            { repetitions: 0, load: '', unit: '' },
            { repetitions: 0, load: '', unit: '' },
          ],
        },
      ],
    },
    objectiveAssessment: {
      tests: [
        {
          testName: '',
          unitName: '',
          value: '',
          dataType: '',
          left: '',
          right: '',
          comments: '',
        },
      ],
    },
    subjectiveAssessment: {
      assessment: '',
    },
    rpe: {
      value: 0, // whole number 0–10
    },
  },
};

export default formSchemas;
