import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Modal,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const GRID_SIZE = 13; // 13x13 grid for better visibility
const CELL_SIZE = Math.floor(Math.min(SCREEN_WIDTH / GRID_SIZE, (SCREEN_HEIGHT - 250) / GRID_SIZE));

// Game constants
const GAME_SPEED = 400; // Move every 400ms
const NUM_ENEMIES = 3; // 3 enemies

// Level configurations
const LEVEL_CONFIG = {
  1: { flowers: 5, enemySpeed: 400, message: "Only 5 flowers? I want more!" },
  2: { flowers: 7, enemySpeed: 400, message: "Hmm... Still not good enough. Try again" },
  3: { flowers: 10, enemySpeed: 350, message: "Thank you for being my valentine. I love you" }
};

// Avatar images - will be loaded from URLs
const BOYFRIEND_IMAGE_URL = 'https://customer-assets.emergentagent.com/job_a75a373f-063f-44b6-ae09-ade04f65be80/artifacts/7a0vegos_avatar_alejandro-Photoroom.png';
const GIRLFRIEND_IMAGE_URL = 'https://customer-assets.emergentagent.com/job_a75a373f-063f-44b6-ae09-ade04f65be80/artifacts/k6w0al1r_avatar_sara-Photoroom.png';

export default function ValentineGame() {
  // Game state
  const [level, setLevel] = useState(1);
  const [playerPos, setPlayerPos] = useState({ x: 1, y: 1 });
  const [girlfriendPos] = useState({ x: GRID_SIZE - 2, y: GRID_SIZE - 2 });
  const [enemies, setEnemies] = useState([]);
  const [flowers, setFlowers] = useState([]);
  const [walls, setWalls] = useState(new Set());
  const [flowersCollected, setFlowersCollected] = useState(0);
  const [gameState, setGameState] = useState('START');
  const [nextDirection, setNextDirection] = useState(null);
  const [showKiss, setShowKiss] = useState(false);

  const gameLoopRef = useRef(null);
  const enemyLoopRef = useRef(null);

  const initializeGame = useCallback(() => {
    const currentLevel = LEVEL_CONFIG[level];
    const newWalls = new Set();
    
    // Create maze walls (Pac-Man style)
    // Outer walls
    for (let i = 0; i < GRID_SIZE; i++) {
      newWalls.add(`0,${i}`);
      newWalls.add(`${GRID_SIZE - 1},${i}`);
      newWalls.add(`${i},0`);
      newWalls.add(`${i},${GRID_SIZE - 1}`);
    }

    // Internal walls pattern
    for (let x = 2; x < GRID_SIZE - 2; x += 3) {
      for (let y = 2; y < GRID_SIZE - 2; y += 3) {
        newWalls.add(`${x},${y}`);
        if (Math.random() > 0.5) {
          newWalls.add(`${x + 1},${y}`);
        } else {
          newWalls.add(`${x},${y + 1}`);
        }
      }
    }

    setWalls(newWalls);

    // Place flowers based on current level
    const newFlowers = [];
    while (newFlowers.length < currentLevel.flowers) {
      const x = Math.floor(Math.random() * (GRID_SIZE - 2)) + 1;
      const y = Math.floor(Math.random() * (GRID_SIZE - 2)) + 1;
      const posKey = `${x},${y}`;
      
      if (!newWalls.has(posKey) && 
          !(x === 1 && y === 1) && 
          !(x === girlfriendPos.x && y === girlfriendPos.y) &&
          !newFlowers.some(f => f.x === x && f.y === y)) {
        newFlowers.push({ x, y });
      }
    }
    setFlowers(newFlowers);

    // Place enemies - spawn them far from player starting position (1,1)
    const newEnemies = [];
    const spawnPoints = [
      { x: GRID_SIZE - 2, y: GRID_SIZE - 2 }, // Bottom-right corner (with girlfriend)
      { x: GRID_SIZE - 2, y: 1 }, // Top-right corner
      { x: 1, y: GRID_SIZE - 2 }, // Bottom-left corner
    ];

    for (let i = 0; i < NUM_ENEMIES; i++) {
      const spawn = spawnPoints[i];
      if (!newWalls.has(`${spawn.x},${spawn.y}`)) {
        newEnemies.push(spawn);
      }
    }
    setEnemies(newEnemies);
  }, [girlfriendPos.x, girlfriendPos.y, level]);

  // Initialize maze when level changes or game starts
  useEffect(() => {
    if (gameState === 'PLAYING' || gameState === 'START') {
      initializeGame();
    }
  }, [initializeGame, level, gameState]);

  const movePlayer = useCallback((direction) => {
    if (!direction) return;

    setPlayerPos(prev => {
      let newX = prev.x;
      let newY = prev.y;

      switch (direction) {
        case 'UP':
          newY = prev.y - 1;
          break;
        case 'DOWN':
          newY = prev.y + 1;
          break;
        case 'LEFT':
          newX = prev.x - 1;
          break;
        case 'RIGHT':
          newX = prev.x + 1;
          break;
      }

      // Check wall collision
      if (walls.has(`${newX},${newY}`)) {
        return prev;
      }

      // Check boundaries
      if (newX < 0 || newX >= GRID_SIZE || newY < 0 || newY >= GRID_SIZE) {
        return prev;
      }

      const newPos = { x: newX, y: newY };

      // Check collision with enemies IMMEDIATELY after moving
      const hitEnemy = enemies.some(e => e.x === newX && e.y === newY);
      if (hitEnemy) {
        setTimeout(() => setGameState('LOSE'), 0);
        return newPos;
      }

      // Check flower collection
      const flowerIndex = flowers.findIndex(f => f.x === newX && f.y === newY);
      if (flowerIndex !== -1) {
        const newFlowers = [...flowers];
        newFlowers.splice(flowerIndex, 1);
        setFlowers(newFlowers);
        setFlowersCollected(c => c + 1);
      }

      // Check girlfriend collision (win condition - must collect ALL flowers for current level)
      const currentLevel = LEVEL_CONFIG[level];
      if (newX === girlfriendPos.x && newY === girlfriendPos.y && flowersCollected >= currentLevel.flowers) {
        setGameState('WIN');
        setShowKiss(true);
      }

      return newPos;
    });
  }, [walls, flowers, girlfriendPos.x, girlfriendPos.y, flowersCollected, level, enemies]);

  const moveEnemies = useCallback(() => {
    setEnemies(prevEnemies => {
      return prevEnemies.map(enemy => {
        // Simple chase AI - move towards player
        const dx = playerPos.x - enemy.x;
        const dy = playerPos.y - enemy.y;

        let newX = enemy.x;
        let newY = enemy.y;

        // Prioritize larger distance
        if (Math.abs(dx) > Math.abs(dy)) {
          newX = enemy.x + (dx > 0 ? 1 : -1);
          if (walls.has(`${newX},${newY}`)) {
            newX = enemy.x;
            newY = enemy.y + (dy > 0 ? 1 : -1);
          }
        } else {
          newY = enemy.y + (dy > 0 ? 1 : -1);
          if (walls.has(`${newX},${newY}`)) {
            newY = enemy.y;
            newX = enemy.x + (dx > 0 ? 1 : -1);
          }
        }

        // Final wall check
        if (walls.has(`${newX},${newY}`)) {
          return enemy;
        }

        const newPos = { x: newX, y: newY };

        // Check collision with player
        if (newX === playerPos.x && newY === playerPos.y) {
          setTimeout(() => setGameState('LOSE'), 0);
        }

        return newPos;
      });
    });
  }, [playerPos.x, playerPos.y, walls]);

  // Game loop - Player movement (continuous movement while holding direction)
  useEffect(() => {
    if (gameState === 'PLAYING') {
      gameLoopRef.current = setInterval(() => {
        // This will be called every GAME_SPEED ms for continuous movement
      }, GAME_SPEED);
    }

    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    };
  }, [gameState]);

  // Enemy movement loop - NO DELAY, starts immediately
  useEffect(() => {
    if (gameState === 'PLAYING') {
      const currentLevel = LEVEL_CONFIG[level];
      enemyLoopRef.current = setInterval(() => {
        moveEnemies();
      }, currentLevel.enemySpeed);
    }

    return () => {
      if (enemyLoopRef.current) clearInterval(enemyLoopRef.current);
    };
  }, [gameState, level, moveEnemies]);

  const handleDirectionPress = (direction) => {
    setNextDirection(direction);
    // Move immediately when button is pressed
    movePlayer(direction);
  };

  const startGame = () => {
    setPlayerPos({ x: 1, y: 1 });
    setFlowersCollected(0);
    setNextDirection(null);
    setShowKiss(false);
    setLevel(1);
    setGameState('PLAYING');
  };

  const nextLevel = () => {
    const newLevel = level + 1;
    setLevel(newLevel);
    setPlayerPos({ x: 1, y: 1 });
    setFlowersCollected(0);
    setNextDirection(null);
    setShowKiss(false);
    setGameState('PLAYING');
  };

  const restartGame = () => {
    setPlayerPos({ x: 1, y: 1 });
    setFlowersCollected(0);
    setNextDirection(null);
    setShowKiss(false);
    setLevel(1);
    setGameState('START');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>💝 Valentine&apos;s Quest</Text>
        <View style={styles.statsContainer}>
          <Text style={styles.stats}>🌹 {flowersCollected}/{LEVEL_CONFIG[level].flowers}</Text>
          {flowersCollected >= LEVEL_CONFIG[level].flowers && (
            <Text style={styles.readyText}>✨ Ready to meet! ✨</Text>
          )}
        </View>
      </View>

      {/* Game Board */}
      <View style={styles.gameBoard}>
        {/* Render grid */}
        {Array.from({ length: GRID_SIZE }).map((_, y) => (
          <View key={y} style={styles.row}>
            {Array.from({ length: GRID_SIZE }).map((_, x) => {
              const isWall = walls.has(`${x},${y}`);
              const isPlayer = playerPos.x === x && playerPos.y === y;
              const isGirlfriend = girlfriendPos.x === x && girlfriendPos.y === y;
              const isEnemy = enemies.some(e => e.x === x && e.y === y);
              const isFlower = flowers.some(f => f.x === x && f.y === y);

              return (
                <View
                  key={x}
                  style={[
                    styles.cell,
                    isWall && styles.wall,
                  ]}
                >
                  {isPlayer && gameState === 'PLAYING' && (
                    <View style={[styles.spriteContainer, { backgroundColor: '#00ff00' }]}>
                      <Image 
                        source={{ uri: BOYFRIEND_IMAGE_URL }}
                        style={styles.avatarImage}
                        contentFit="contain"
                        cachePolicy="memory-disk"
                        placeholder="🧑"
                      />
                    </View>
                  )}
                  {isGirlfriend && (
                    <View style={[styles.spriteContainer, { backgroundColor: '#ff1493' }]}>
                      <Image 
                        source={{ uri: GIRLFRIEND_IMAGE_URL }}
                        style={styles.avatarImage}
                        contentFit="contain"
                        cachePolicy="memory-disk"
                        placeholder="💃"
                      />
                    </View>
                  )}
                  {isEnemy && gameState === 'PLAYING' && (
                    <View style={styles.spriteContainer}>
                      <Text style={styles.sprite}>💻</Text>
                    </View>
                  )}
                  {isFlower && (
                    <View style={styles.spriteContainer}>
                      <Text style={styles.flowerSprite}>🌹</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {/* Controls */}
      {gameState === 'PLAYING' && (
        <View style={styles.controls}>
          <View style={styles.controlRow}>
            <TouchableOpacity
              style={styles.arrowButton}
              onPress={() => handleDirectionPress('UP')}
            >
              <Text style={styles.arrow}>▲</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.controlRow}>
            <TouchableOpacity
              style={styles.arrowButton}
              onPress={() => handleDirectionPress('LEFT')}
            >
              <Text style={styles.arrow}>◀</Text>
            </TouchableOpacity>
            <View style={styles.spacer} />
            <TouchableOpacity
              style={styles.arrowButton}
              onPress={() => handleDirectionPress('RIGHT')}
            >
              <Text style={styles.arrow}>▶</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.controlRow}>
            <TouchableOpacity
              style={styles.arrowButton}
              onPress={() => handleDirectionPress('DOWN')}
            >
              <Text style={styles.arrow}>▼</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Start Screen */}
      <Modal visible={gameState === 'START'} transparent animationType="fade">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>💝 Valentine&apos;s Quest</Text>
            <Text style={styles.modalText}>
              Do you still love her? Show it!
            </Text>
            <Text style={styles.modalInstructions}>
              🌹 Collect flowers{'\n'}
              💻 Avoid UC3M laptops{'\n'}
              💕 Find your valentine!
            </Text>
            <TouchableOpacity style={styles.button} onPress={startGame}>
              <Text style={styles.buttonText}>Start Game</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Game Over Screen */}
      <Modal visible={gameState === 'LOSE'} transparent animationType="fade">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>💔 Caught!</Text>
            <Text style={styles.modalText}>
              The UC3M laptop caught you and you have to do work for Uni now. You won&apos;t get to your valentine in time!
            </Text>
            <TouchableOpacity style={styles.button} onPress={restartGame}>
              <Text style={styles.buttonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Win Screen with Level-Based Messages */}
      <Modal visible={gameState === 'WIN'} transparent animationType="fade">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            {showKiss && (
              <View style={styles.kissContainer}>
                <View style={styles.avatarsRow}>
                  <Image 
                    source={{ uri: BOYFRIEND_IMAGE_URL }}
                    style={styles.winAvatar}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                  />
                  <Image 
                    source={{ uri: GIRLFRIEND_IMAGE_URL }}
                    style={styles.winAvatar}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                  />
                </View>
                <Text style={styles.hearts}>💕 ❤️ 💖 ❤️ 💕</Text>
              </View>
            )}
            <Text style={styles.winTitle}>
              {LEVEL_CONFIG[level].message}
            </Text>
            <Text style={styles.winStats}>
              🌹 Collected all {flowersCollected} flowers!
            </Text>
            {level < 3 ? (
              <TouchableOpacity style={styles.button} onPress={nextLevel}>
                <Text style={styles.buttonText}>Next Challenge</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.button} onPress={restartGame}>
                <Text style={styles.buttonText}>Play Again</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a0a1f',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 40 : 20,
    paddingBottom: 10,
  },
  header: {
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#ff69b4',
    marginBottom: 6,
  },
  statsContainer: {
    alignItems: 'center',
  },
  stats: {
    fontSize: 20,
    color: '#fff',
    fontWeight: 'bold',
  },
  readyText: {
    fontSize: 14,
    color: '#ffd700',
    fontWeight: 'bold',
    marginTop: 4,
  },
  gameBoard: {
    backgroundColor: '#000',
    padding: 2,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#ff69b4',
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    backgroundColor: '#1a1a2e',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: '#0f0f1a',
  },
  wall: {
    backgroundColor: '#4a0e4e',
  },
  spriteContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sprite: {
    fontSize: CELL_SIZE * 0.8,
  },
  flowerSprite: {
    fontSize: CELL_SIZE * 0.7,
  },
  avatarImage: {
    width: '90%',
    height: '90%',
  },
  controls: {
    marginTop: 20,
    alignItems: 'center',
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 4,
  },
  arrowButton: {
    width: 70,
    height: 70,
    backgroundColor: '#ff1493',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 15,
    margin: 4,
    shadowColor: '#ff69b4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  arrow: {
    fontSize: 32,
    color: '#fff',
    fontWeight: 'bold',
  },
  spacer: {
    width: 70,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#2a1a3a',
    padding: 30,
    borderRadius: 20,
    alignItems: 'center',
    minWidth: SCREEN_WIDTH * 0.8,
    borderWidth: 3,
    borderColor: '#ff69b4',
  },
  modalTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ff69b4',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalText: {
    fontSize: 18,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 15,
  },
  modalInstructions: {
    fontSize: 16,
    color: '#ffd700',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 28,
  },
  modalStats: {
    fontSize: 16,
    color: '#ffd700',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#ff1493',
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 25,
    shadowColor: '#ff69b4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  kissContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    gap: 20,
  },
  winAvatar: {
    width: 100,
    height: 100,
  },
  kissEmoji: {
    fontSize: 80,
    marginBottom: 10,
  },
  hearts: {
    fontSize: 24,
    letterSpacing: 8,
  },
  winTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#ff69b4',
    marginBottom: 15,
    textAlign: 'center',
    lineHeight: 36,
  },
  loveMessage: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ff1493',
    marginBottom: 20,
    textAlign: 'center',
  },
  winStats: {
    fontSize: 16,
    color: '#ffd700',
    marginBottom: 20,
  },
});
