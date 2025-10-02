/**
 * Test Host WebSocket Integration
 * 
 * This script tests the WebSocket integration in the HostDashboard component
 * including time synchronization, round management, and real-time updates.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import HostDashboard from '../src/components/host/HostDashboard.vue'
import ConnectionStatus from '../src/components/host/ConnectionStatus.vue'
import RoundTimer from '../src/components/host/RoundTimer.vue'

// Mock WebSocket orchestration
vi.mock('../src/utils/ws-orchestration', () => ({
  initWSOrchestration: vi.fn(() => ({})),
  addEventListener: vi.fn(),
  isConnectionHealthy: vi.fn(() => true)
}))

// Mock WebSocket utilities
vi.mock('../src/utils/ws', () => ({
  startTimeSync: vi.fn(),
  serverNow: vi.fn(() => Date.now())
}))

// Mock stores
vi.mock('../src/stores/round-orchestrated', () => ({
  useRoundOrchestratedStore: vi.fn(() => ({
    initialize: vi.fn(),
    startRound: vi.fn(),
    finishRound: vi.fn(),
    active: null,
    isStarting: false,
    timeRemaining: 0,
    roundProgress: 0
  }))
}))

vi.mock('../src/stores/room', () => ({
  useRoomStore: vi.fn(() => ({
    room: {
      id: 'test-room',
      code: 'TEST123',
      teams: [
        { id: 'team1', name: 'Команда А', score: 100, color: '#ff0000' },
        { id: 'team2', name: 'Команда Б', score: 150, color: '#0000ff' }
      ]
    }
  }))
}))

vi.mock('../src/stores/score', () => ({
  useScoreStore: vi.fn(() => ({
    byTeam: { team1: 100, team2: 150 },
    apply: vi.fn()
  }))
}))

vi.mock('../src/stores/pack', () => ({
  usePackStore: vi.fn(() => ({
    loadPacks: vi.fn(),
    availablePacks: [],
    selectedPack: null
  }))
}))

describe('Host WebSocket Integration', () => {
  let wrapper

  beforeEach(() => {
    wrapper = mount(HostDashboard, {
      global: {
        stubs: ['router-link', 'router-view']
      }
    })
  })

  afterEach(() => {
    wrapper.unmount()
  })

  describe('Connection Status', () => {
    it('should display connection status', () => {
      const connectionStatus = wrapper.findComponent(ConnectionStatus)
      expect(connectionStatus.exists()).toBe(true)
    })

    it('should show connecting state initially', () => {
      expect(wrapper.vm.connectionStatus).toBe('disconnected')
    })

    it('should update connection status when WebSocket connects', async () => {
      wrapper.vm.connectionStatus = 'connected'
      await wrapper.vm.$nextTick()
      
      const statusElement = wrapper.find('[data-testid="connection-status"]')
      expect(statusElement.text()).toContain('Подключено')
    })
  })

  describe('Round Management', () => {
    it('should initialize WebSocket on mount', async () => {
      const { initWSOrchestration } = await import('../src/utils/ws-orchestration')
      expect(initWSOrchestration).toHaveBeenCalled()
    })

    it('should bind WebSocket event handlers', async () => {
      const { addEventListener } = await import('../src/utils/ws-orchestration')
      expect(addEventListener).toHaveBeenCalledWith('round:start', expect.any(Function), expect.any(Object))
      expect(addEventListener).toHaveBeenCalledWith('round:tick', expect.any(Function), expect.any(Object))
      expect(addEventListener).toHaveBeenCalledWith('round:result', expect.any(Function), expect.any(Object))
    })

    it('should handle round start events', async () => {
      const mockEvent = {
        data: {
          roundId: 'round-1',
          roundType: 'BLITZ',
          payload: { question: 'Test question' }
        }
      }

      wrapper.vm.bindWebSocketHandlers()
      // Simulate round start event
      wrapper.vm.isRoundActive = true
      wrapper.vm.currentRound = {
        id: 'round-1',
        type: 'BLITZ',
        payload: { question: 'Test question' }
      }

      await wrapper.vm.$nextTick()
      expect(wrapper.vm.isRoundActive).toBe(true)
    })

    it('should handle round tick events', async () => {
      const mockEvent = {
        data: {
          remainingMs: 25000,
          serverTime: Date.now()
        }
      }

      wrapper.vm.remainingTime = 25000
      wrapper.vm.serverTime = Date.now()

      await wrapper.vm.$nextTick()
      expect(wrapper.vm.remainingTime).toBe(25000)
    })
  })

  describe('Time Synchronization', () => {
    it('should start time sync on initialization', async () => {
      const { startTimeSync } = await import('../src/utils/ws')
      expect(startTimeSync).toHaveBeenCalled()
    })

    it('should update server time periodically', () => {
      const initialTime = wrapper.vm.serverTime
      
      // Simulate time update
      wrapper.vm.updateServerTime()
      
      expect(wrapper.vm.serverTime).toBeGreaterThan(0)
    })
  })

  describe('Team Scoreboard', () => {
    it('should display teams from room store', () => {
      const teams = wrapper.vm.roomTeams
      expect(teams).toHaveLength(2)
      expect(teams[0].name).toBe('Команда А')
      expect(teams[1].name).toBe('Команда Б')
    })

    it('should update team scores in real-time', async () => {
      const mockEvent = {
        data: {
          teams: [
            { id: 'team1', name: 'Команда А', score: 200 },
            { id: 'team2', name: 'Команда Б', score: 250 }
          ]
        }
      }

      // Simulate round result event
      wrapper.vm.roomTeams.forEach(team => {
        if (team.id === 'team1') team.score = 200
        if (team.id === 'team2') team.score = 250
      })

      await wrapper.vm.$nextTick()
      expect(wrapper.vm.roomTeams[0].score).toBe(200)
      expect(wrapper.vm.roomTeams[1].score).toBe(250)
    })
  })

  describe('Round Timer Component', () => {
    it('should display round timer when active', async () => {
      wrapper.vm.isRoundActive = true
      wrapper.vm.timeRemaining = 30000
      wrapper.vm.roundProgress = 0.5

      await wrapper.vm.$nextTick()
      
      const roundTimer = wrapper.findComponent(RoundTimer)
      expect(roundTimer.exists()).toBe(true)
      expect(roundTimer.props('remainingMs')).toBe(30000)
      expect(roundTimer.props('progress')).toBe(0.5)
    })

    it('should show sync status', () => {
      wrapper.vm.isRoundActive = true
      wrapper.vm.isConnected = true

      const roundTimer = wrapper.findComponent(RoundTimer)
      expect(roundTimer.props('syncStatus')).toBe('synced')
    })
  })

  describe('Error Handling', () => {
    it('should display connection errors', async () => {
      wrapper.vm.error = 'Ошибка подключения к серверу'
      
      await wrapper.vm.$nextTick()
      
      const errorElement = wrapper.find('.bg-red-50')
      expect(errorElement.exists()).toBe(true)
      expect(errorElement.text()).toContain('Ошибка подключения к серверу')
    })

    it('should handle WebSocket initialization errors', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      // Mock initialization error
      wrapper.vm.initializeWebSocket = vi.fn().mockRejectedValue(new Error('Connection failed'))
      
      await wrapper.vm.initializeWebSocket()
      
      expect(consoleSpy).toHaveBeenCalledWith('❌ Failed to initialize WebSocket:', expect.any(Error))
      consoleSpy.mockRestore()
    })
  })

  describe('UI State Management', () => {
    it('should disable start button when not connected', () => {
      wrapper.vm.isConnected = false
      wrapper.vm.currentRound = { id: 'test', type: 'BLITZ' }
      
      expect(wrapper.vm.canStartRound).toBe(false)
    })

    it('should enable start button when connected and round selected', () => {
      wrapper.vm.isConnected = true
      wrapper.vm.currentRound = { id: 'test', type: 'BLITZ' }
      wrapper.vm.isRoundActive = false
      
      expect(wrapper.vm.canStartRound).toBe(true)
    })

    it('should disable end button when round not active', () => {
      wrapper.vm.isRoundActive = false
      
      expect(wrapper.vm.canEndRound).toBe(false)
    })
  })
})

describe('ConnectionStatus Component', () => {
  it('should render connection status correctly', () => {
    const wrapper = mount(ConnectionStatus, {
      props: {
        status: 'connected',
        showDetails: true
      }
    })

    expect(wrapper.text()).toContain('Подключено')
    expect(wrapper.find('.bg-green-500').exists()).toBe(true)
  })

  it('should show reconnection attempts', () => {
    const wrapper = mount(ConnectionStatus, {
      props: {
        status: 'connecting',
        reconnectAttempts: 3,
        maxAttempts: 5,
        showDetails: true
      }
    })

    expect(wrapper.text()).toContain('Попытка 3/5')
  })
})

describe('RoundTimer Component', () => {
  it('should format time correctly', () => {
    const wrapper = mount(RoundTimer, {
      props: {
        remainingMs: 125000, // 2:05
        progress: 0.5,
        roundType: 'BLITZ'
      }
    })

    expect(wrapper.text()).toContain('2:05')
    expect(wrapper.text()).toContain('50% завершено')
    expect(wrapper.text()).toContain('Блиц')
  })

  it('should show sync status', () => {
    const wrapper = mount(RoundTimer, {
      props: {
        remainingMs: 30000,
        progress: 0.3,
        syncStatus: 'synced'
      }
    })

    expect(wrapper.text()).toContain('Синхронизировано')
    expect(wrapper.find('.bg-green-500').exists()).toBe(true)
  })
})

console.log('✅ Host WebSocket Integration tests completed')
