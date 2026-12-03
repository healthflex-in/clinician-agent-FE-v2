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
        frequency: null, // number, blank until entered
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

  // Assessment Form
  assessment: {
    plan: {
      advice: '',
      plans: [
        {
          exercise: '',
          comments: '',
          set: [
            {
              repetitions: 0,
              load: '',
              unit: '',
            },
          ],
          duration: {
            value: 0,
            unit: '',
          },
        },
      ],
    },
    subjectiveAssessment: {
      assessment: '',
    },
    objectiveAssessment: {
      tests: [
        {
          testName: '',
          unitName: '',
          value: 0,
          left: 0,
          right: 0,
          comments: '',
        },
      ],
    },
    rpe: {
      value: 0,
    },
  },
};

export default formSchemas;
