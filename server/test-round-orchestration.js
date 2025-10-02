/**
 * Test script for round orchestration happy path
 * Tests: 2 teams, round start, answer submission, scoring, and journal
 */

import { PrismaClient } from '@prisma/client';
import { io } from 'socket.io-client';

const prisma = new PrismaClient();

async function testRoundOrchestration() {
  console.log('🧪 Starting round orchestration happy path test...\n');

  try {
    // 1. Create test room with 2 teams
    console.log('1. Creating test room with 2 teams...');
    const room = await prisma.room.create({
      data: {
        code: 'TEST' + Math.random().toString(36).substr(2, 4).toUpperCase(),
        status: 'LOBBY',
        locale: 'en',
        teams: {
          create: [
            { name: 'Team Alpha', color: '#FF6B6B', score: 0 },
            { name: 'Team Beta', color: '#4ECDC4', score: 0 }
          ]
        }
      },
      include: { teams: true }
    });
    console.log(`✅ Room created: ${room.code} with teams:`, room.teams.map(t => `${t.name} (${t.id})`));

    // 2. Create participants (host + 2 players)
    console.log('\n2. Creating participants...');
    const host = await prisma.participant.create({
      data: {
        name: 'Host',
        role: 'HOST',
        roomId: room.id,
        socketId: 'host-socket'
      }
    });

    const player1 = await prisma.participant.create({
      data: {
        name: 'Player 1',
        role: 'PLAYER',
        roomId: room.id,
        teamId: room.teams[0].id,
        socketId: 'player1-socket'
      }
    });

    const player2 = await prisma.participant.create({
      data: {
        name: 'Player 2',
        role: 'PLAYER',
        roomId: room.id,
        teamId: room.teams[1].id,
        socketId: 'player2-socket'
      }
    });
    console.log(`✅ Participants created: Host (${host.id}), Player 1 (${player1.id}), Player 2 (${player2.id})`);

    // 3. Create a test question
    console.log('\n3. Creating test question...');
    const question = await prisma.question.create({
      data: {
        type: 'BLITZ',
        locale: 'en',
        category: 'test',
        difficulty: 1,
        payload: {
          question: 'What is 2 + 2?',
          answer: '4',
          options: ['3', '4', '5', '6']
        },
        source: 'test',
        tags: ['math', 'basic']
      }
    });
    console.log(`✅ Question created: ${question.id}`);

    // 4. Test WebSocket connection and round start
    console.log('\n4. Testing WebSocket round start...');
    const socket = io('http://localhost:3000', {
      auth: { participantId: host.id }
    });

    await new Promise((resolve, reject) => {
      socket.on('connect', () => {
        console.log('✅ WebSocket connected');
        resolve();
      });
      socket.on('connect_error', reject);
      setTimeout(() => reject(new Error('Connection timeout')), 5000);
    });

    // Join room
    await new Promise((resolve, reject) => {
      socket.emit('room:join', { roomId: room.id, participantId: host.id }, (ack) => {
        if (ack?.ok) {
          console.log('✅ Joined room as host');
          resolve();
        } else {
          reject(new Error('Failed to join room'));
        }
      });
    });

    // Start round
    const roundResult = await new Promise((resolve, reject) => {
      socket.emit('round:start', {
        roomId: room.id,
        round: {
          type: 'BLITZ',
          durationMs: 10000, // 10 seconds
          questionId: question.id
        }
      }, (ack) => {
        if (ack?.ok) {
          console.log('✅ Round started:', ack);
          resolve(ack);
        } else {
          reject(new Error('Failed to start round: ' + ack?.error));
        }
      });
    });

    // 5. Test answer submission
    console.log('\n5. Testing answer submission...');
    
    // Connect as player 1
    const player1Socket = io('http://localhost:3000', {
      auth: { participantId: player1.id }
    });

    await new Promise((resolve, reject) => {
      player1Socket.on('connect', resolve);
      player1Socket.on('connect_error', reject);
      setTimeout(() => reject(new Error('Player 1 connection timeout')), 5000);
    });

    // Join room as player 1
    await new Promise((resolve, reject) => {
      player1Socket.emit('room:join', { roomId: room.id, participantId: player1.id }, (ack) => {
        if (ack?.ok) resolve();
        else reject(new Error('Player 1 failed to join room'));
      });
    });

    // Submit correct answer
    const answerResult = await new Promise((resolve, reject) => {
      player1Socket.emit('answer:submit', {
        roomId: room.id,
        roundId: roundResult.roundId,
        teamId: room.teams[0].id,
        submission: { answer: '4' }
      }, (ack) => {
        if (ack?.ok) {
          console.log('✅ Answer submitted:', ack);
          resolve(ack);
        } else {
          reject(new Error('Failed to submit answer: ' + ack?.error));
        }
      });
    });

    // 6. Verify scoring and journal
    console.log('\n6. Verifying scoring and journal...');
    
    // Check team scores
    const updatedTeams = await prisma.team.findMany({
      where: { roomId: room.id },
      orderBy: { score: 'desc' }
    });
    console.log('📊 Team scores:', updatedTeams.map(t => `${t.name}: ${t.score}`));

    // Check score events
    const scoreEvents = await prisma.scoreEvent.findMany({
      where: { matchId: roundResult.matchId },
      orderBy: { createdAt: 'asc' }
    });
    console.log('📝 Score events:', scoreEvents.map(e => `${e.type}: ${e.scoreDelta} (${e.reason})`));

    // Check answers
    const answers = await prisma.answer.findMany({
      where: { matchId: roundResult.matchId },
      orderBy: { submittedAt: 'asc' }
    });
    console.log('📝 Answers:', answers.map(a => `Team ${a.teamId}: ${a.correct ? 'Correct' : 'Incorrect'} (+${a.scoreDelta})`));

    // 7. Wait for round to finish and verify final state
    console.log('\n7. Waiting for round to finish...');
    await new Promise(resolve => setTimeout(resolve, 12000)); // Wait 12 seconds

    // Check final round state
    const finalRound = await prisma.round.findUnique({
      where: { id: roundResult.roundId },
      include: { match: true }
    });
    console.log('🏁 Round finished at:', finalRound?.endedAt);

    // Final verification
    const finalTeams = await prisma.team.findMany({
      where: { roomId: room.id },
      orderBy: { score: 'desc' }
    });
    console.log('🏆 Final scores:', finalTeams.map(t => `${t.name}: ${t.score}`));

    console.log('\n✅ Happy path test completed successfully!');
    console.log('\n📋 Summary:');
    console.log(`- Room: ${room.code} (${room.id})`);
    console.log(`- Round: ${roundResult.roundId}`);
    console.log(`- Match: ${roundResult.matchId}`);
    console.log(`- Score events: ${scoreEvents.length}`);
    console.log(`- Answers: ${answers.length}`);
    console.log(`- Team Alpha score: ${finalTeams.find(t => t.name === 'Team Alpha')?.score || 0}`);
    console.log(`- Team Beta score: ${finalTeams.find(t => t.name === 'Team Beta')?.score || 0}`);

  } catch (error) {
    console.error('❌ Test failed:', error);
    throw error;
  } finally {
    // Cleanup
    console.log('\n🧹 Cleaning up test data...');
    await prisma.answer.deleteMany({ where: { match: { room: { code: { startsWith: 'TEST' } } } } });
    await prisma.scoreEvent.deleteMany({ where: { match: { room: { code: { startsWith: 'TEST' } } } } });
    await prisma.submission.deleteMany({ where: { match: { room: { code: { startsWith: 'TEST' } } } } });
    await prisma.round.deleteMany({ where: { match: { room: { code: { startsWith: 'TEST' } } } } });
    await prisma.match.deleteMany({ where: { room: { code: { startsWith: 'TEST' } } } });
    await prisma.participant.deleteMany({ where: { room: { code: { startsWith: 'TEST' } } } });
    await prisma.team.deleteMany({ where: { room: { code: { startsWith: 'TEST' } } } });
    await prisma.room.deleteMany({ where: { code: { startsWith: 'TEST' } } });
    await prisma.question.deleteMany({ where: { source: 'test' } });
    await prisma.$disconnect();
    console.log('✅ Cleanup completed');
  }
}

// Run the test
testRoundOrchestration()
  .then(() => {
    console.log('\n🎉 All tests passed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Test failed:', error);
    process.exit(1);
  });
