import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from 'react-native-google-mobile-ads';

const RAW_SITE_URL =
  process.env.EXPO_PUBLIC_SITE_URL ||
  process.env.EXPO_PUBLIC_API_URL ||
  'https://unfiltered26.vercel.app';
const API_BASE_URL = RAW_SITE_URL.replace(/\/+$/, '');

// Uses Google's official TestIds.REWARDED in dev builds; configure EXPO_PUBLIC_ADMOB_REWARDED_ID for production
const REWARDED_AD_UNIT_ID = __DEV__
  ? TestIds.REWARDED
  : process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID || '';

const DAILY_CAP_LIMIT = 20;
const DAILY_CAP_STORAGE_KEY = 'unfiltered26_daily_rewarded_views';

export interface HintMessage {
  id: string;
  promptUsed: string;
  content: string;
  hintDevice: string | null;
  hintLocation: string | null;
  hintTimeStreak: string | null;
  hintAiClue: string | null;
  unlockedTier: number;
}

interface HintUnlockScreenProps {
  username: string;
  secretToken: string;
  /**
   * Server-verified reward token (e.g., short-lived signed receipt from AdMob SSV).
   * Never hardcode long-lived server secrets inside the mobile bundle.
   */
  adVerificationToken: string;
  initialMessage: HintMessage;
  onMessageUpdated?: (updated: HintMessage) => void;
  onBack?: () => void;
}

interface DailyCapState {
  date: string;
  count: number;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

async function readDailyCount(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(DAILY_CAP_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as DailyCapState;
    if (parsed.date !== getTodayKey()) return 0;
    return typeof parsed.count === 'number' ? parsed.count : 0;
  } catch {
    return 0;
  }
}

async function incrementDailyCount(): Promise<number> {
  const current = await readDailyCount();
  const next = current + 1;
  try {
    const payload: DailyCapState = { date: getTodayKey(), count: next };
    await AsyncStorage.setItem(DAILY_CAP_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function HintUnlockScreen({
  username,
  secretToken,
  adVerificationToken,
  initialMessage,
  onMessageUpdated,
  onBack,
}: HintUnlockScreenProps) {
  const [message, setMessage] = useState<HintMessage>(initialMessage);
  const [adLoaded, setAdLoaded] = useState(false);
  const [adLoading, setAdLoading] = useState(true);
  const [unlocking, setUnlocking] = useState(false);
  const [dailyCount, setDailyCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const rewardedRef = useRef<RewardedAd | null>(null);
  const earnedRef = useRef(false);

  const loadDailyCap = useCallback(async () => {
    const count = await readDailyCount();
    setDailyCount(count);
  }, []);

  const callUnlockHintApi = useCallback(async () => {
    if (!adVerificationToken) {
      setErrorMessage('Missing verified reward token. Update the app or try again.');
      return;
    }

    setUnlocking(true);
    setErrorMessage('');
    setStatusMessage('Opening mystery chest...');

    try {
      const response = await fetch(`${API_BASE_URL}/api/unlock-hint`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${secretToken}`,
        },
        body: JSON.stringify({
          username,
          messageId: message.id,
          adVerificationToken,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data?.error || 'Could not unlock hint chest.');
        setStatusMessage('');
        return;
      }

      if (data?.message) {
        const updated = data.message as HintMessage;
        setMessage(updated);
        onMessageUpdated?.(updated);
        const updatedCount = await incrementDailyCount();
        setDailyCount(updatedCount);
        setStatusMessage(`Chest ${updated.unlockedTier}/3 unlocked!`);
      }
    } catch {
      setErrorMessage('Network error while unlocking hint. Check your connection.');
      setStatusMessage('');
    } finally {
      setUnlocking(false);
    }
  }, [username, secretToken, adVerificationToken, message.id, onMessageUpdated]);

  const preloadRewardedAd = useCallback(() => {
    if (!REWARDED_AD_UNIT_ID) {
      setAdLoading(false);
      setAdLoaded(false);
      setErrorMessage('Rewarded ad unit ID is not configured for this build.');
      return;
    }

    setAdLoading(true);
    setAdLoaded(false);
    earnedRef.current = false;

    const ad = RewardedAd.createForAdRequest(REWARDED_AD_UNIT_ID, {
      requestNonPersonalizedAdsOnly: false,
    });

    const unsubLoaded = ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
      setAdLoaded(true);
      setAdLoading(false);
    });

    const unsubEarned = ad.addAdEventListener(
      RewardedAdEventType.EARNED_REWARD,
      () => {
        earnedRef.current = true;
      }
    );

    const unsubClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
      unsubLoaded();
      unsubEarned();
      unsubClosed();
      unsubError();

      if (earnedRef.current) {
        void callUnlockHintApi();
      } else {
        setStatusMessage('Watch the full video to open the chest.');
      }

      preloadRewardedAd();
    });

    const unsubError = ad.addAdEventListener(AdEventType.ERROR, () => {
      setAdLoading(false);
      setAdLoaded(false);
      setErrorMessage('Ad unavailable right now. Tap Retry in a moment.');
    });

    rewardedRef.current = ad;
    ad.load();
  }, [callUnlockHintApi]);

  useEffect(() => {
    void loadDailyCap();
    preloadRewardedAd();
  }, [loadDailyCap, preloadRewardedAd]);

  const handleWatchAd = async () => {
    setErrorMessage('');
    setStatusMessage('');

    if (message.unlockedTier >= 3) return;

    if (dailyCount >= DAILY_CAP_LIMIT) {
      setErrorMessage('Daily limit reached (20 rewarded views). Come back tomorrow!');
      return;
    }

    if (!adLoaded || !rewardedRef.current) {
      preloadRewardedAd();
      setStatusMessage('Loading video ad...');
      return;
    }

    try {
      await rewardedRef.current.show();
    } catch {
      setErrorMessage('Could not display ad. Please retry.');
      preloadRewardedAd();
    }
  };

  const chests = [
    {
      tier: 1,
      title: 'Watch Ad 1/3: Phone Model',
      subtitle: 'Reveal iPhone, Samsung Galaxy, Tecno, Infinix, Redmi & more',
      value: message.hintDevice,
      accent: '#58CC02',
      accentDark: '#58A700',
      tint: '#F2FCE6',
    },
    {
      tier: 2,
      title: 'Watch Ad 2/3: City & Streak',
      subtitle: 'Edge city header, Africa/Lagos timestamp & repeat count',
      value:
        message.hintLocation || message.hintTimeStreak
          ? `${message.hintLocation ?? 'Location unavailable'} • ${message.hintTimeStreak ?? ''}`
          : null,
      accent: '#CE82FF',
      accentDark: '#A560E8',
      tint: '#F8F0FF',
    },
    {
      tier: 3,
      title: 'Watch Ad 3/3: AI Detective Clue',
      subtitle: '2-sentence vibe & personality guess from Detective Owl',
      value: message.hintAiClue,
      accent: '#FFC800',
      accentDark: '#E5A400',
      tint: '#FFF9DF',
    },
  ];

  const remainingToday = Math.max(0, DAILY_CAP_LIMIT - dailyCount);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          {onBack ? (
            <Pressable onPress={onBack} style={styles.backBtn} hitSlop={8}>
              <Text style={styles.backBtnText}>← Back</Text>
            </Pressable>
          ) : (
            <View />
          )}
          <Text style={styles.capText}>
            {remainingToday}/{DAILY_CAP_LIMIT} free views left today
          </Text>
        </View>

        <Text style={styles.heading}>Mystery Hint Chests</Text>
        <Text style={styles.subheading}>
          Unlock sender clues sequentially by watching short rewarded videos.
        </Text>

        <View style={styles.messageCard}>
          <Text style={styles.promptLabel}>{message.promptUsed}</Text>
          <Text style={styles.messageText}>{message.content}</Text>
        </View>

        <View style={styles.chestList}>
          {chests.map((chest) => {
            const unlocked = message.unlockedTier >= chest.tier;
            const isNext = message.unlockedTier + 1 === chest.tier;

            return (
              <View
                key={chest.tier}
                style={[
                  styles.chestCard,
                  unlocked && { borderColor: chest.accent, backgroundColor: chest.tint },
                ]}
              >
                <View style={styles.chestHeader}>
                  <Text style={styles.chestTitle}>{chest.title}</Text>
                  <Text
                    style={[
                      styles.chestStatus,
                      { color: unlocked ? chest.accentDark : '#999999' },
                    ]}
                  >
                    {unlocked ? 'UNLOCKED' : isNext ? 'NEXT UP' : 'LOCKED'}
                  </Text>
                </View>

                {unlocked && chest.value ? (
                  <Text style={styles.revealedValue}>{chest.value}</Text>
                ) : (
                  <Text style={styles.chestSubtitle}>{chest.subtitle}</Text>
                )}

                {isNext && (
                  <Pressable
                    onPress={handleWatchAd}
                    disabled={unlocking || adLoading || remainingToday === 0}
                    style={[
                      styles.ctaButton,
                      {
                        backgroundColor: chest.accent,
                        borderColor: chest.accentDark,
                        opacity: unlocking || adLoading || remainingToday === 0 ? 0.65 : 1,
                      },
                    ]}
                  >
                    {unlocking || adLoading ? (
                      <ActivityIndicator color={chest.tier === 3 ? '#3C3C3C' : '#FFFFFF'} />
                    ) : (
                      <Text
                        style={[
                          styles.ctaButtonText,
                          chest.tier === 3 && { color: '#3C3C3C' },
                        ]}
                      >
                        {adLoaded
                          ? `WATCH AD ${chest.tier}/3 TO OPEN`
                          : 'RETRY LOADING AD'}
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>

        {statusMessage ? <Text style={styles.statusText}>{statusMessage}</Text> : null}
        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F7F7',
  },
  container: {
    padding: 20,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backBtn: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E5E5E5',
  },
  backBtnText: {
    fontWeight: '800',
    fontSize: 13,
    color: '#3C3C3C',
  },
  capText: {
    fontWeight: '700',
    fontSize: 12,
    color: '#777777',
  },
  heading: {
    fontSize: 28,
    fontWeight: '900',
    color: '#3C3C3C',
    marginTop: 4,
  },
  subheading: {
    fontSize: 14,
    fontWeight: '600',
    color: '#777777',
    marginBottom: 4,
  },
  messageCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#E5E5E5',
    borderRadius: 20,
    padding: 18,
    gap: 6,
  },
  promptLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#777777',
  },
  messageText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#3C3C3C',
    lineHeight: 24,
  },
  chestList: {
    gap: 12,
  },
  chestCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#E5E5E5',
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  chestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  chestTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#3C3C3C',
    flex: 1,
  },
  chestStatus: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  chestSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#777777',
  },
  revealedValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#3C3C3C',
    lineHeight: 21,
  },
  ctaButton: {
    marginTop: 6,
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  statusText: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: '#58A700',
    marginTop: 4,
  },
  errorText: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: '#D33131',
    marginTop: 4,
  },
});
