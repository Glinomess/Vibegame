import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { RoundType, Locale } from '@prisma/client';

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);

// Base question schema
export const questionBaseSchema = {
  type: 'object',
  required: ['type', 'locale', 'category', 'payload'],
  properties: {
    type: {
      type: 'string',
      enum: Object.values(RoundType)
    },
    locale: {
      type: 'string',
      enum: Object.values(Locale)
    },
    category: {
      type: 'string',
      minLength: 1,
      maxLength: 100
    },
    difficulty: {
      type: 'integer',
      minimum: 0,
      maximum: 10,
      default: 0
    },
    payload: {
      type: 'object'
    },
    source: {
      type: 'string',
      maxLength: 200
    },
    tags: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 50
      },
      maxItems: 10
    }
  },
  additionalProperties: false
};

// Blitz question payload schema
export const blitzPayloadSchema = {
  type: 'object',
  required: ['prompt', 'options', 'answerIndex'],
  properties: {
    prompt: {
      type: 'string',
      minLength: 1,
      maxLength: 500
    },
    options: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 200
      },
      minItems: 2,
      maxItems: 6
    },
    answerIndex: {
      type: 'integer',
      minimum: 0
    },
    answer: {
      type: 'string',
      maxLength: 200
    },
    explanation: {
      type: 'string',
      maxLength: 1000
    },
    clipId: {
      type: 'string',
      maxLength: 100
    }
  },
  additionalProperties: false
};

// Fact/Myth question payload schema
export const factMythPayloadSchema = {
  type: 'object',
  required: ['statement', 'isFact'],
  properties: {
    statement: {
      type: 'string',
      minLength: 1,
      maxLength: 500
    },
    isFact: {
      type: 'boolean'
    },
    explanation: {
      type: 'string',
      maxLength: 1000
    },
    factLabel: {
      type: 'string',
      maxLength: 50,
      default: 'Fact'
    },
    mythLabel: {
      type: 'string',
      maxLength: 50,
      default: 'Myth'
    },
    clipId: {
      type: 'string',
      maxLength: 100
    }
  },
  additionalProperties: false
};

// Timeline question payload schema
export const timelinePayloadSchema = {
  type: 'object',
  required: ['items'],
  properties: {
    prompt: {
      type: 'string',
      maxLength: 500,
      default: ''
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        required: ['label', 'year'],
        properties: {
          id: {
            type: 'string',
            maxLength: 50
          },
          label: {
            type: 'string',
            minLength: 1,
            maxLength: 200
          },
          year: {
            type: 'integer',
            minimum: -3000,
            maximum: 3000
          },
          description: {
            type: 'string',
            maxLength: 500
          }
        },
        additionalProperties: false
      },
      minItems: 2,
      maxItems: 10
    },
    clipId: {
      type: 'string',
      maxLength: 100
    }
  },
  additionalProperties: false
};

// Odd One Out question payload schema
export const oddOneOutPayloadSchema = {
  type: 'object',
  required: ['items', 'oddIndex'],
  properties: {
    prompt: {
      type: 'string',
      maxLength: 500,
      default: 'Найдите лишнее слово:'
    },
    items: {
      type: 'array',
      items: {
        type: 'string',
        minLength: 1,
        maxLength: 200
      },
      minItems: 3,
      maxItems: 8
    },
    oddIndex: {
      type: 'integer',
      minimum: 0
    },
    explanation: {
      type: 'string',
      maxLength: 1000
    },
    clipId: {
      type: 'string',
      maxLength: 100
    }
  },
  additionalProperties: false
};

// Common Link question payload schema
export const commonLinkPayloadSchema = {
  type: 'object',
  required: ['items', 'answer'],
  properties: {
    prompt: {
      type: 'string',
      maxLength: 500,
      default: 'Найдите общую связь между элементами:'
    },
    items: {
      type: 'array',
      items: {
        type: 'string',
        minLength: 1,
        maxLength: 200
      },
      minItems: 2,
      maxItems: 8
    },
    answer: {
      type: 'string',
      minLength: 1,
      maxLength: 200
    },
    synonyms: {
      type: 'array',
      items: {
        type: 'string',
        minLength: 1,
        maxLength: 200
      },
      maxItems: 10
    },
    hint: {
      type: 'string',
      maxLength: 500
    },
    explanation: {
      type: 'string',
      maxLength: 1000
    },
    clipId: {
      type: 'string',
      maxLength: 100
    }
  },
  additionalProperties: false
};

// GeoMap question payload schema
export const geoMapPayloadSchema = {
  type: 'object',
  required: ['answer', 'toleranceKm'],
  properties: {
    prompt: {
      type: 'string',
      maxLength: 500,
      default: 'Найдите указанное место на карте:'
    },
    answer: {
      type: 'object',
      required: ['lat', 'lng'],
      properties: {
        lat: {
          type: 'number',
          minimum: -90,
          maximum: 90
        },
        lng: {
          type: 'number',
          minimum: -180,
          maximum: 180
        }
      },
      additionalProperties: false
    },
    toleranceKm: {
      type: 'number',
      minimum: 0.1,
      maximum: 10000,
      default: 100
    },
    explanation: {
      type: 'string',
      maxLength: 1000
    },
    clipId: {
      type: 'string',
      maxLength: 100
    }
  },
  additionalProperties: false
};

// Final question payload schema
export const finalPayloadSchema = {
  type: 'object',
  required: ['questionType'],
  properties: {
    prompt: {
      type: 'string',
      maxLength: 500,
      default: 'Финал: сделайте ставку и ответьте на вопрос'
    },
    questionType: {
      type: 'string',
      enum: ['blitz', 'factmyth', 'text'],
      default: 'blitz'
    },
    // Blitz question properties
    options: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 200
      },
      minItems: 2,
      maxItems: 6
    },
    answerIndex: {
      type: 'integer',
      minimum: 0
    },
    // Fact/Myth question properties
    statement: {
      type: 'string',
      maxLength: 500
    },
    isFact: {
      type: 'boolean'
    },
    // Text question properties
    answer: {
      type: 'string',
      maxLength: 200
    },
    synonyms: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 200
      },
      maxItems: 10
    },
    explanation: {
      type: 'string',
      maxLength: 1000
    },
    clipId: {
      type: 'string',
      maxLength: 100
    }
  },
  additionalProperties: false
};

// Melody question payload schema
export const melodyPayloadSchema = {
  type: 'object',
  required: ['prompt', 'clipId', 'answer'],
  properties: {
    prompt: {
      type: 'string',
      minLength: 1,
      maxLength: 500
    },
    clipId: {
      type: 'string',
      minLength: 1,
      maxLength: 100
    },
    answer: {
      type: 'string',
      minLength: 1,
      maxLength: 200
    },
    explanation: {
      type: 'string',
      maxLength: 1000
    }
  },
  additionalProperties: false
};

// Scene question payload schema
export const scenePayloadSchema = {
  type: 'object',
  required: ['prompt', 'stillId', 'answer'],
  properties: {
    prompt: {
      type: 'string',
      minLength: 1,
      maxLength: 500
    },
    stillId: {
      type: 'string',
      minLength: 1,
      maxLength: 100
    },
    answer: {
      type: 'string',
      minLength: 1,
      maxLength: 200
    },
    explanation: {
      type: 'string',
      maxLength: 1000
    }
  },
  additionalProperties: false
};

// Complete question schema with payload validation
export const questionSchema = {
  ...questionBaseSchema,
  properties: {
    ...questionBaseSchema.properties,
    payload: {
      oneOf: [
        { ...blitzPayloadSchema },
        { ...factMythPayloadSchema },
        { ...timelinePayloadSchema },
        { ...oddOneOutPayloadSchema },
        { ...commonLinkPayloadSchema },
        { ...geoMapPayloadSchema },
        { ...finalPayloadSchema },
        { ...melodyPayloadSchema },
        { ...scenePayloadSchema }
      ]
    }
  }
};

// Validation functions
export const validateQuestion = ajv.compile(questionSchema);
export const validateBlitzPayload = ajv.compile(blitzPayloadSchema);
export const validateFactMythPayload = ajv.compile(factMythPayloadSchema);
export const validateTimelinePayload = ajv.compile(timelinePayloadSchema);
export const validateOddOneOutPayload = ajv.compile(oddOneOutPayloadSchema);
export const validateCommonLinkPayload = ajv.compile(commonLinkPayloadSchema);
export const validateGeoMapPayload = ajv.compile(geoMapPayloadSchema);
export const validateFinalPayload = ajv.compile(finalPayloadSchema);
export const validateMelodyPayload = ajv.compile(melodyPayloadSchema);
export const validateScenePayload = ajv.compile(scenePayloadSchema);

// Type definitions
export interface QuestionBase {
  type: RoundType;
  locale: Locale;
  category: string;
  difficulty?: number;
  payload: any;
  source?: string;
  tags?: string[];
}

export interface BlitzPayload {
  prompt: string;
  options: string[];
  answerIndex: number;
  answer?: string;
  explanation?: string;
}

export interface FactMythPayload {
  statement: string;
  isFact: boolean;
  explanation?: string;
  factLabel?: string;
  mythLabel?: string;
}

export interface TimelineItem {
  id?: string;
  label: string;
  year: number;
  description?: string;
}

export interface TimelinePayload {
  prompt?: string;
  items: TimelineItem[];
}

export interface OddOneOutPayload {
  prompt?: string;
  items: string[];
  oddIndex: number;
  explanation?: string;
}

export interface CommonLinkPayload {
  prompt?: string;
  items: string[];
  answer: string;
  synonyms?: string[];
  hint?: string;
  explanation?: string;
}

export interface GeoMapPayload {
  prompt?: string;
  answer: {
    lat: number;
    lng: number;
  };
  toleranceKm: number;
  explanation?: string;
}

export interface FinalPayload {
  prompt?: string;
  questionType: 'blitz' | 'factmyth' | 'text';
  // Blitz question properties
  options?: string[];
  answerIndex?: number;
  // Fact/Myth question properties
  statement?: string;
  isFact?: boolean;
  // Text question properties
  answer?: string;
  synonyms?: string[];
  explanation?: string;
  clipId?: string;
}

export interface MelodyPayload {
  prompt: string;
  clipId: string;
  answer: string;
  explanation?: string;
}

export interface ScenePayload {
  prompt: string;
  stillId: string;
  answer: string;
  explanation?: string;
}

export type QuestionPayload = BlitzPayload | FactMythPayload | TimelinePayload | OddOneOutPayload | CommonLinkPayload | GeoMapPayload | FinalPayload | MelodyPayload | ScenePayload;

export interface Question extends QuestionBase {
  id?: string;
  createdAt?: Date;
}
