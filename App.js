import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Animated, Easing } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';

const HIGH_SCORE_KEY = 'SPACE_ESCAPE_HIGH_SCORE';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;

const SHIP_WIDTH = 60;
const SHIP_HEIGHT = 70;
const SHIP_BOTTOM_OFFSET = 40;
const MOVE_STEP = 30;

const ASTEROID_SIZE = 40;
const ASTEROID_SPEED = 5;
const LOOP_INTERVAL = 30;

const GAME_AREA_HEIGHT = SCREEN_HEIGHT * 0.55;

function randomAsteroidX() {
  return Math.floor(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
}

export default function App() {
  const [score, setScore] = useState(0);
  const [shipPosition, setShipPosition] = useState(
    SCREEN_WIDTH / 2 - SHIP_WIDTH / 2
  );
  const [asteroid, setAsteroid] = useState({ x: randomAsteroidX(), y: 0 });
  const [isGameOver, setIsGameOver] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [highScore, setHighScore] = useState(0);

  const shipPositionRef = useRef(shipPosition);
  shipPositionRef.current = shipPosition;

  // ---- ANIMATION VALUES ----
  // An Animated.Value is a special number React Native can update on the
  // native side, outside of the normal render cycle, so movement looks smooth.
  const shipAnim = useRef(new Animated.Value(shipPosition)).current;
  const asteroidSpin = useRef(new Animated.Value(0)).current;

  // Whenever shipPosition (our real state) changes, smoothly animate the
  // ship's visual position toward it instead of snapping instantly.
  useEffect(() => {
    Animated.timing(shipAnim, {
      toValue: shipPosition,
      duration: 150,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false, // false because we're animating "left", a layout property
    }).start();
  }, [shipPosition]);

  // A continuous spinning animation for the asteroid, looping forever.
  useEffect(() => {
    Animated.loop(
      Animated.timing(asteroidSpin, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true, // true because rotation is a transform, which IS native-driver friendly
      })
    ).start();
  }, []);

  const spinInterpolation = asteroidSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // ---- LOAD HIGH SCORE WHEN THE APP STARTS ----
  // This effect has an empty dependency array [], so it only runs ONCE,
  // right after the component first renders.
  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const savedValue = await AsyncStorage.getItem(HIGH_SCORE_KEY);
        if (savedValue !== null) {
          // AsyncStorage only stores strings, so convert it back to a number
          setHighScore(parseInt(savedValue, 10));
        }
      } catch (error) {
        console.log('Failed to load high score', error);
      }
    };

    loadHighScore();
  }, []);

  // Whenever the game ends, check if we beat the high score and save it
  useEffect(() => {
    if (isGameOver && score > highScore) {
      setHighScore(score);
      AsyncStorage.setItem(HIGH_SCORE_KEY, score.toString()).catch((error) =>
        console.log('Failed to save high score', error)
      );
    }
  }, [isGameOver]);

  const moveLeft = () => {
    setShipPosition((prev) => Math.max(0, prev - MOVE_STEP));
  };

  const moveRight = () => {
    setShipPosition((prev) =>
      Math.min(SCREEN_WIDTH - SHIP_WIDTH, prev + MOVE_STEP)
    );
  };

  // ---- RESTART / START GAME ----
  // This resets every piece of state that describes "one round" of the game
  // back to its starting value, then flips isRunning to true to kick off
  // the game loop again.
  const startGame = () => {
    setScore(0); // back to zero points
    setAsteroid({ x: randomAsteroidX(), y: 0 }); // fresh asteroid at a new random spot, top of screen
    setShipPosition(SCREEN_WIDTH / 2 - SHIP_WIDTH / 2); // ship back to center
    setIsGameOver(false); // hide the Game Over overlay
    setIsRunning(true); // (re)start the game loop
  };

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    const loopId = setInterval(() => {
      setAsteroid((prevAsteroid) => {
        const newY = prevAsteroid.y + ASTEROID_SPEED;

        const shipLeft = shipPositionRef.current;
        const shipRight = shipLeft + SHIP_WIDTH;
        const shipTop = GAME_AREA_HEIGHT - SHIP_BOTTOM_OFFSET - SHIP_HEIGHT;
        const shipBottom = GAME_AREA_HEIGHT - SHIP_BOTTOM_OFFSET;

        const asteroidLeft = prevAsteroid.x;
        const asteroidRight = asteroidLeft + ASTEROID_SIZE;
        const asteroidTop = newY;
        const asteroidBottom = newY + ASTEROID_SIZE;

        const overlapsHorizontally =
          asteroidLeft < shipRight && asteroidRight > shipLeft;
        const overlapsVertically =
          asteroidTop < shipBottom && asteroidBottom > shipTop;

        if (overlapsHorizontally && overlapsVertically) {
          setIsRunning(false);
          setIsGameOver(true);
          return prevAsteroid;
        }

        if (newY > GAME_AREA_HEIGHT) {
          setScore((prevScore) => prevScore + 1);
          return { x: randomAsteroidX(), y: 0 };
        }

        return { ...prevAsteroid, y: newY };
      });
    }, LOOP_INTERVAL);

    return () => clearInterval(loopId);
  }, [isRunning]);

  return (
    <LinearGradient
      colors={['#0B0E23', '#1B1F4B', '#2A1B4D']}
      style={styles.container}
    >
      <Text style={styles.title}>Space Escape Runner</Text>

      <Text style={styles.scoreLabel}>Score</Text>
      <Text style={styles.scoreValue}>{score}</Text>
      <Text style={styles.highScoreText}>High Score: {highScore}</Text>

      <View style={[styles.gameArea, { height: GAME_AREA_HEIGHT }]}>
        {(isRunning || isGameOver) && (
          <Animated.View
            style={[
              styles.asteroid,
              {
                left: asteroid.x,
                top: asteroid.y,
                transform: [{ rotate: spinInterpolation }],
              },
            ]}
          >
            <View style={styles.craterOne} />
            <View style={styles.craterTwo} />
          </Animated.View>
        )}

        <Animated.View style={[styles.spaceship, { left: shipAnim }]}>
          <View style={styles.cockpit} />
          <View style={styles.shipNose} />
          <View style={styles.shipBody}>
            <View style={styles.shipStripe} />
          </View>
          <View style={styles.finLeft} />
          <View style={styles.finRight} />
          <View style={styles.flameContainer}>
            <View style={styles.flameOuter} />
            <View style={styles.flameInner} />
          </View>
        </Animated.View>

        {isGameOver && (
          <View style={styles.gameOverOverlay}>
            <Text style={styles.gameOverText}>Game Over</Text>
            <Text style={styles.finalScoreText}>Final Score: {score}</Text>
          </View>
        )}
      </View>

      <View style={styles.controlsRow}>
        <TouchableOpacity
          style={styles.controlButton}
          onPress={moveLeft}
          disabled={!isRunning}
        >
          <Text style={styles.controlButtonText}>◀ Move Left</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.controlButton}
          onPress={moveRight}
          disabled={!isRunning}
        >
          <Text style={styles.controlButtonText}>Move Right ▶</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.startButton} onPress={startGame}>
        <Text style={styles.startButtonText}>
          {isGameOver ? 'Restart Game' : 'Start Game'}
        </Text>
      </TouchableOpacity>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 70,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 1,
    textShadowColor: 'rgba(0, 229, 255, 0.6)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  scoreLabel: {
    marginTop: 20,
    fontSize: 14,
    color: '#8A8FB9',
    textTransform: 'uppercase',
  },
  scoreValue: {
    fontSize: 42,
    fontWeight: '700',
    color: '#00E5FF',
  },
  highScoreText: {
    marginTop: 4,
    fontSize: 14,
    color: '#FFD54F',
    fontWeight: '600',
  },
  gameArea: {
    width: '100%',
    marginTop: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  spaceship: {
    position: 'absolute',
    bottom: 40,
    width: SHIP_WIDTH,
    height: SHIP_HEIGHT,
    alignItems: 'center',
  },
  cockpit: {
    position: 'absolute',
    top: 8,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#B9F6FF',
    borderWidth: 2,
    borderColor: '#00E5FF',
    zIndex: 2,
  },
  shipNose: {
    width: 0,
    height: 0,
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderBottomWidth: 25,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#00E5FF',
  },
  shipBody: {
    width: 40,
    height: 30,
    backgroundColor: '#4C6FFF',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shipStripe: {
    width: 40,
    height: 6,
    backgroundColor: '#00E5FF',
  },
  finLeft: {
    position: 'absolute',
    bottom: 18,
    left: -6,
    width: 0,
    height: 0,
    borderTopWidth: 14,
    borderBottomWidth: 0,
    borderRightWidth: 14,
    borderTopColor: 'transparent',
    borderRightColor: '#3355DD',
  },
  finRight: {
    position: 'absolute',
    bottom: 18,
    right: -6,
    width: 0,
    height: 0,
    borderTopWidth: 14,
    borderBottomWidth: 0,
    borderLeftWidth: 14,
    borderTopColor: 'transparent',
    borderLeftColor: '#3355DD',
  },
  flameContainer: {
    alignItems: 'center',
    marginTop: 2,
  },
  flameOuter: {
    width: 16,
    height: 20,
    backgroundColor: '#FF7A00',
    borderRadius: 8,
    position: 'absolute',
  },
  flameInner: {
    width: 8,
    height: 12,
    backgroundColor: '#FFD54F',
    borderRadius: 4,
    marginTop: 4,
  },
  asteroid: {
    position: 'absolute',
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
    backgroundColor: '#9C7150',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#5A3A22',
  },
  craterOne: {
    position: 'absolute',
    top: 8,
    left: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#5A3A22',
    opacity: 0.6,
  },
  craterTwo: {
    position: 'absolute',
    bottom: 6,
    right: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#5A3A22',
    opacity: 0.6,
  },
  gameOverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 35, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameOverText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FF4C4C',
    marginBottom: 10,
  },
  finalScoreText: {
    fontSize: 18,
    color: '#FFFFFF',
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '85%',
    marginTop: 16,
    marginBottom: 16,
  },
  controlButton: {
    backgroundColor: 'rgba(27, 31, 59, 0.9)',
    borderColor: '#4C6FFF',
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    shadowColor: '#4C6FFF',
    shadowOpacity: 0.5,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  controlButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  startButton: {
    backgroundColor: '#00E5FF',
    paddingVertical: 16,
    paddingHorizontal: 60,
    borderRadius: 30,
    marginBottom: 40,
    shadowColor: '#00E5FF',
    shadowOpacity: 0.7,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  startButtonText: {
    color: '#0B0E23',
    fontSize: 18,
    fontWeight: 'bold',
  },
});