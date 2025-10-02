// Mock data for development when database is not available

export const mockRooms = [
  {
    id: 'mock-room-1',
    code: 'TEST123',
    name: 'Test Room',
    status: 'WAITING' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    teams: [],
    participants: []
  }
];

export const mockQuestions = [
  {
    id: 'mock-question-1',
    text: 'What is the capital of France?',
    type: 'TEXT' as const,
    difficulty: 'EASY' as const,
    points: 10,
    timeLimit: 30,
    options: ['Paris', 'London', 'Berlin', 'Madrid'],
    correctAnswer: 'Paris',
    explanation: 'Paris is the capital and largest city of France.',
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    id: 'mock-question-2',
    text: 'What is 2 + 2?',
    type: 'TEXT' as const,
    difficulty: 'EASY' as const,
    points: 5,
    timeLimit: 15,
    options: ['3', '4', '5', '6'],
    correctAnswer: '4',
    explanation: '2 + 2 equals 4.',
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

export const mockPacks = [
  {
    id: 'mock-pack-1',
    name: 'General Knowledge',
    description: 'Basic general knowledge questions',
    difficulty: 'EASY' as const,
    questionCount: 2,
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

// Mock Prisma client for development
export class MockPrisma {
  room = {
    findUnique: async (args: any) => {
      if (args.where.code) {
        return mockRooms.find(r => r.code === args.where.code) || null;
      }
      if (args.where.id) {
        return mockRooms.find(r => r.id === args.where.id) || null;
      }
      return null;
    },
    findUniqueOrThrow: async (args: any) => {
      const result = await this.room.findUnique(args);
      if (!result) throw new Error('Room not found');
      return result;
    },
    create: async (args: any) => {
      const newRoom = {
        id: `mock-room-${Date.now()}`,
        code: args.data.code || 'MOCK' + Math.random().toString(36).substr(2, 5).toUpperCase(),
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
        teams: [],
        participants: []
      };
      mockRooms.push(newRoom);
      return newRoom;
    },
    update: async (args: any) => {
      const room = mockRooms.find(r => r.id === args.where.id);
      if (room) {
        Object.assign(room, args.data);
        room.updatedAt = new Date();
      }
      return room;
    }
  };

  question = {
    findUnique: async (args: any) => {
      return mockQuestions.find(q => q.id === args.where.id) || null;
    },
    findMany: async (args: any) => {
      let questions = [...mockQuestions];
      
      if (args.where) {
        if (args.where.difficulty) {
          questions = questions.filter(q => q.difficulty === args.where.difficulty);
        }
        if (args.where.type) {
          questions = questions.filter(q => q.type === args.where.type);
        }
      }
      
      if (args.orderBy) {
        questions.sort((a, b) => {
          if (args.orderBy.createdAt === 'desc') {
            return b.createdAt.getTime() - a.createdAt.getTime();
          }
          return a.createdAt.getTime() - b.createdAt.getTime();
        });
      }
      
      return questions;
    }
  };

  pack = {
    findUnique: async (args: any) => {
      return mockPacks.find(p => p.id === args.where.id) || null;
    },
    findMany: async () => mockPacks
  };

  team = {
    findFirst: async (args: any) => {
      // Return null for now - teams will be created dynamically
      return null;
    },
    create: async (args: any) => {
      return {
        id: `mock-team-${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    },
    findMany: async (args: any) => {
      return [];
    },
    update: async (args: any) => {
      return { id: args.where.id, ...args.data };
    }
  };

  participant = {
    findUnique: async (args: any) => {
      return null;
    },
    findFirst: async (args: any) => {
      return null;
    },
    create: async (args: any) => {
      return {
        id: `mock-participant-${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    },
    update: async (args: any) => {
      return { id: args.where.id, ...args.data };
    },
    updateMany: async (args: any) => {
      return { count: 0 };
    }
  };

  match = {
    findFirst: async (args: any) => {
      return null;
    },
    create: async (args: any) => {
      return {
        id: `mock-match-${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    }
  };

  round = {
    findUnique: async (args: any) => {
      return null;
    },
    findFirst: async (args: any) => {
      return null;
    },
    create: async (args: any) => {
      return {
        id: `mock-round-${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    },
    update: async (args: any) => {
      return { id: args.where.id, ...args.data };
    }
  };

  submission = {
    create: async (args: any) => {
      return {
        id: `mock-submission-${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    }
  };

  $queryRaw = async (query: any) => {
    return [{ '?column?': 1 }];
  };
}

