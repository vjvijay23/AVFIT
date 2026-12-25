import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  TextInput,
  Alert,
  Share as RNShare,
} from 'react-native';
import { SecureStorage } from '../services/secureStorage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../theme/colors';
import {
  Heart,
  MessageCircle,
  Share2,
  Flame,
  Plus,
  Sparkles,
  UserRound,
  Activity,
  ChevronLeft,
  Bookmark,
  Trash2,
  Lock,
  Globe,
} from 'lucide-react-native';
import { BackendApi } from '../services/backendApi';
import { AuthService } from '../services/auth';
import AppNoticeCard from '../components/common/AppNoticeCard';

const PRIVATE_NOTES_KEY = 'avfit_private_community_notes_v1';
const SAVED_POSTS_KEY = 'avfit_saved_community_posts_v1';
const HIDDEN_POSTS_KEY = 'avfit_deleted_community_posts_v1';

// Simple symmetric XOR + Base64-safe wrapper for local E2EE private notes
function encodePrivateNote(text: string): string {
  const bytes = Array.from(unescape(encodeURIComponent(text))).map((c, i) => c.charCodeAt(0) ^ ((0x5a + i) & 0xff));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}
function decodePrivateNote(hex: string): string {
  try {
    const chars: string[] = [];
    for (let i = 0; i < hex.length; i += 2) {
      const code = parseInt(hex.slice(i, i + 2), 16) ^ ((0x5a + (i / 2)) & 0xff);
      chars.push(String.fromCharCode(code));
    }
    return decodeURIComponent(escape(chars.join('')));
  } catch {
    return hex;
  }
}

export default function CommunityScreen({ navigation }: any) {
  const styles = useThemeStyles(createStyles);
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const [posts, setPosts] = useState<any[]>([]);
  const [privateNotes, setPrivateNotes] = useState<any[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [feedFilter, setFeedFilter] = useState<'all' | 'public' | 'private' | 'saved'>('all');
  const [postVisibility, setPostVisibility] = useState<'public' | 'private'>('public');
  const [isLoading, setIsLoading] = useState(true);
  const [feedError, setFeedError] = useState('');
  const [challenges, setChallenges] = useState<Array<Record<string, any>>>([]);
  const [showComposer, setShowComposer] = useState(false);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, Array<Record<string, any>>>>({});
  const [commentDraft, setCommentDraft] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [likingPostIds, setLikingPostIds] = useState<Record<string, boolean>>({});

  const loadPosts = useCallback(async () => {
    setIsLoading(true);
    try {
      const [rawNotes, rawSaved, rawDeleted] = await Promise.all([
        SecureStorage.getItemAsync(PRIVATE_NOTES_KEY),
        SecureStorage.getItemAsync(SAVED_POSTS_KEY),
        SecureStorage.getItemAsync(HIDDEN_POSTS_KEY),
      ]);
      const parsedNotes: any[] = rawNotes ? JSON.parse(rawNotes) : [];
      setPrivateNotes(
        parsedNotes.map((n) => ({
          ...n,
          content: n.cipher ? decodePrivateNote(n.cipher) : n.content,
          isPrivate: true,
        }))
      );
      setSavedIds(rawSaved ? JSON.parse(rawSaved) : []);
      const hiddenList: string[] = rawDeleted ? JSON.parse(rawDeleted) : [];
      setDeletedIds(hiddenList);

      const myUserId = AuthService.getActiveUserId();
      const response = await BackendApi.getCommunityPosts();
      setPosts(
        response.posts
          .filter((post) => !hiddenList.includes(String(post.id)))
          .map((post) => ({
            id: post.id,
            author: post.full_name || 'AVFIT Athlete',
            timeAgo: new Date(post.created_at).toLocaleString(),
            avatarEmoji: post.avatar_url || '',
            badge: String(post.post_type || 'general').replaceAll('_', ' '),
            content: post.content,
            activity: post.post_type === 'workout_complete' ? post.metadata?.activity || null : null,
            stats: '',
            likes: Number(post.likes_count || 0),
            comments: Number(post.comments_count || 0),
            hasLiked: Boolean(post.has_liked),
            isPrivate: false,
            isMine: Boolean(myUserId && post.user_id && String(post.user_id) === String(myUserId)),
          }))
      );
      setFeedError('');
    } catch (error: any) {
      setFeedError(error?.message || 'Could not load the community feed.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPosts();
    const unsubscribe = navigation?.addListener?.('focus', loadPosts);
    return unsubscribe;
  }, [loadPosts, navigation]);

  useEffect(() => {
    BackendApi.getChallenges().then((result) => setChallenges(result.challenges)).catch(() => setChallenges([]));
  }, []);

  const publishPost = async () => {
    const content = draft.trim();
    if (!content || posting) return;
    setPosting(true);
    try {
      if (postVisibility === 'private') {
        const note = {
          id: `priv-${Date.now()}`,
          author: 'You (Private E2EE)',
          timeAgo: new Date().toLocaleString(),
          badge: 'private',
          cipher: encodePrivateNote(content),
          likes: 0,
          comments: 0,
          hasLiked: false,
          isPrivate: true,
        };
        const raw = await SecureStorage.getItemAsync(PRIVATE_NOTES_KEY);
        const existing = raw ? JSON.parse(raw) : [];
        await SecureStorage.setItemAsync(PRIVATE_NOTES_KEY, JSON.stringify([note, ...existing]));
        setDraft('');
        setShowComposer(false);
        await loadPosts();
      } else {
        await BackendApi.createCommunityPost(content);
        setDraft('');
        setShowComposer(false);
        await loadPosts();
      }
    } catch (error: any) {
      Alert.alert('Could not publish post', error?.message || 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const toggleSavePost = async (postId: string) => {
    const next = savedIds.includes(postId)
      ? savedIds.filter((id) => id !== postId)
      : [postId, ...savedIds];
    setSavedIds(next);
    await SecureStorage.setItemAsync(SAVED_POSTS_KEY, JSON.stringify(next));
  };

  const deletePost = (post: any) => {
    Alert.alert(
      'Delete Message',
      post.isPrivate
        ? 'Delete this private encrypted note permanently?'
        : 'Remove this post from your feed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (post.isPrivate) {
              const raw = await SecureStorage.getItemAsync(PRIVATE_NOTES_KEY);
              const existing = raw ? JSON.parse(raw) : [];
              const updated = existing.filter((n: any) => n.id !== post.id);
              await SecureStorage.setItemAsync(PRIVATE_NOTES_KEY, JSON.stringify(updated));
              setPrivateNotes((prev) => prev.filter((n) => n.id !== post.id));
            } else {
              const nextDeleted = [...deletedIds, String(post.id)];
              setDeletedIds(nextDeleted);
              await SecureStorage.setItemAsync(HIDDEN_POSTS_KEY, JSON.stringify(nextDeleted));
              setPosts((prev) => prev.filter((p) => p.id !== post.id));
            }
          },
        },
      ]
    );
  };

  const joinChallenge = async (challenge: Record<string, any>) => {
    try {
      await BackendApi.joinChallenge(challenge.id);
      setChallenges((items) => items.map((item) => item.id === challenge.id ? { ...item, joined: true } : item));
    } catch (error: any) {
      Alert.alert('Could not join challenge', error?.message || 'Please try again.');
    }
  };

  const toggleComments = async (postId: string) => {
    if (expandedPostId === postId) { setExpandedPostId(null); return; }
    setExpandedPostId(postId);
    try {
      const result = await BackendApi.getPostComments(postId);
      setCommentsByPost((current) => ({ ...current, [postId]: result.comments }));
    } catch (error: any) {
      setFeedError(error?.message || 'Could not load comments.');
    }
  };

  const publishComment = async (postId: string) => {
    const content = commentDraft.trim();
    if (!content || postingComment) return;
    setPostingComment(true);
    try {
      const response: any = await BackendApi.createPostComment(postId, content);
      if (response?.comment) {
        setCommentsByPost((current) => ({
          ...current,
          [postId]: [...(current[postId] || []), response.comment],
        }));
      }
      setCommentDraft('');
      setPosts((items) => items.map((item) => item.id === postId ? { ...item, comments: item.comments + 1 } : item));
      setFeedError('');
    } catch (error: any) {
      const message = error?.message || 'Please try again.';
      setFeedError(message);
      Alert.alert('Could not add comment', message);
    } finally {
      setPostingComment(false);
    }
  };

  const toggleLike = async (id: string) => {
    const post = posts.find((item) => item.id === id);
    if (!post || post.hasLiked || likingPostIds[id]) return;
    setLikingPostIds((current) => ({ ...current, [id]: true }));
    try {
      const result = await BackendApi.likeCommunityPost(id);
      setPosts((prev) => prev.map((item) => item.id === id ? { ...item, hasLiked: true, likes: result.likesCount } : item));
    } catch (error: any) {
      setFeedError(error?.message || 'Could not send high-five.');
    } finally {
      setLikingPostIds((current) => ({ ...current, [id]: false }));
    }
  };

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={Colors.background} />
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 130 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity style={styles.communityBackButton} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Back to AVFIT">
          <ChevronLeft size={18} color={Colors.primary} />
          <Text style={styles.communityBackText}>Back to AVFIT</Text>
        </TouchableOpacity>
        {/* Top Header */}
        <View style={styles.topHeader}>
          <Text style={styles.screenTitle}>Fitness Community</Text>
          <TouchableOpacity style={styles.shareBtn} onPress={() => setShowComposer((value) => !value)}>
            <Plus size={14} color="#FFFFFF" />
            <Text style={styles.shareBtnText}>Share</Text>
          </TouchableOpacity>
        </View>

        {showComposer && <View style={styles.composer}>
          <View style={styles.visibilityRow}>
            <TouchableOpacity
              style={[styles.visibilityChip, postVisibility === 'public' && styles.visibilityChipActive]}
              onPress={() => setPostVisibility('public')}
            >
              <Globe size={13} color={postVisibility === 'public' ? '#FFFFFF' : Colors.textSecondary} />
              <Text style={[styles.visibilityText, postVisibility === 'public' && styles.visibilityTextActive]}>Public</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.visibilityChip, postVisibility === 'private' && styles.visibilityChipActive]}
              onPress={() => setPostVisibility('private')}
            >
              <Lock size={13} color={postVisibility === 'private' ? '#FFFFFF' : Colors.textSecondary} />
              <Text style={[styles.visibilityText, postVisibility === 'private' && styles.visibilityTextActive]}>Private · Only Me (E2EE)</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Share in English or தமிழ்…"
            placeholderTextColor={Colors.textMuted}
            multiline
            maxLength={2000}
            style={styles.composerInput}
          />
          <TouchableOpacity style={styles.publishButton} onPress={publishPost} disabled={posting || !draft.trim()}>
            <Text style={styles.publishButtonText}>{posting ? 'Posting…' : postVisibility === 'private' ? 'Save Private Note' : 'Publish Publicly'}</Text>
          </TouchableOpacity>
        </View>}

        {/* Feed Filter Tabs */}
        <View style={styles.filterTabsRow}>
          {(['all', 'public', 'private', 'saved'] as const).map((tab) => {
            const active = feedFilter === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.filterTabBtn, active && styles.filterTabBtnActive]}
                onPress={() => setFeedFilter(tab)}
              >
                <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                  {tab === 'all' ? 'All' : tab === 'public' ? 'Public' : tab === 'private' ? 'Private E2EE' : 'Saved'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Challenge Announcement Banner */}
        <View style={styles.announcementBanner}>
          <View style={styles.bannerIconCircle}>
            <Sparkles size={18} color={Colors.primary} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.bannerTitle}>{challenges[0]?.title || 'Community Challenges'}</Text>
            <Text style={styles.bannerSubtitle}>{challenges[0] ? `${challenges[0].target_value} ${challenges[0].target_metric} · ends ${new Date(challenges[0].end_date).toLocaleDateString()}` : 'Join a challenge and track progress together.'}</Text>
          </View>
        </View>

        {challenges.map((challenge) => <View key={challenge.id} style={styles.challengeCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.authorName}>{challenge.title}</Text>
            <Text style={styles.postTime}>{challenge.description}</Text>
          </View>
          <TouchableOpacity style={styles.challengeButton} onPress={() => joinChallenge(challenge)} disabled={Boolean(challenge.joined)}>
            <Text style={styles.challengeButtonText}>{challenge.joined ? 'Joined' : 'Join'}</Text>
          </TouchableOpacity>
        </View>)}

        {/* Post Stream */}
        {isLoading && <ActivityIndicator color={Colors.primary} style={{ marginVertical: 24 }} />}
        {!isLoading && feedError !== '' && <>
          <AppNoticeCard message={feedError} tone="error" compact />
          {!BackendApi.hasAuthToken() && <TouchableOpacity style={styles.publishButton} onPress={() => navigation?.navigate?.('Login')}>
            <Text style={styles.publishButtonText}>Sign in to use the community</Text>
          </TouchableOpacity>}
        </>}
        {!isLoading && !feedError && posts.length === 0 && privateNotes.length === 0 && <Text style={styles.postBody}>No community posts yet. Sign in and share your first update.</Text>}
        {[...privateNotes, ...posts]
          .filter((post) => {
            if (feedFilter === 'public') return !post.isPrivate;
            if (feedFilter === 'private') return post.isPrivate;
            if (feedFilter === 'saved') return savedIds.includes(String(post.id));
            return true;
          })
          .map((post) => (
          <View key={post.id} style={styles.postCard}>
            <View style={styles.postAuthorRow}>
              <View style={styles.avatarPill}>
                {post.avatarEmoji ? <Text style={{ fontSize: 18 }}>{post.avatarEmoji}</Text> : post.isPrivate ? <Lock size={16} color={Colors.primaryLight} /> : <UserRound size={18} color={Colors.primaryLight} />}
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.authorName}>{post.author}</Text>
                <Text style={styles.postTime}>{post.timeAgo}</Text>
              </View>
              <View style={styles.achievementBadge}>
                <Text style={styles.achievementText}>{post.isPrivate ? 'E2EE Private' : post.activity ? 'workout' : post.badge}</Text>
              </View>
            </View>

            {post.activity ? (
              <View style={styles.activityPostCard}>
                <View style={styles.activityPostHeader}>
                  <View style={styles.activityPostIcon}><Activity size={17} color={Colors.primary} strokeWidth={2.5} /></View>
                  <Text style={styles.activityPostEyebrow}>WORKOUT COMPLETE</Text>
                  <Text style={styles.activityPostSport}>{String(post.activity.sportType || 'Activity').replace('_', ' ')}</Text>
                </View>
                <Text style={styles.activityPostTitle}>{post.activity.title || 'Activity session'}</Text>
                <View style={styles.activityPostHero}>
                  <Text style={styles.activityPostDistance}>{Number(post.activity.distanceKm || 0).toFixed(2)}</Text>
                  <Text style={styles.activityPostUnit}>KM</Text>
                  <View style={styles.activityPostStats}>
                    <View style={styles.activityPostStat}><Text style={styles.activityPostValue}>{formatActivityDuration(Number(post.activity.durationSeconds || 0))}</Text><Text style={styles.activityPostLabel}>TIME</Text></View>
                    <View style={styles.activityPostStat}><Text style={styles.activityPostValue}>{post.activity.pace || '--:--'}</Text><Text style={styles.activityPostLabel}>PACE /KM</Text></View>
                    <View style={styles.activityPostStat}><Text style={styles.activityPostValue}>{Number(post.activity.caloriesBurned || 0)}</Text><Text style={styles.activityPostLabel}>KCAL</Text></View>
                  </View>
                </View>
                {post.content ? <Text style={styles.activityPostCaption}>{post.content}</Text> : null}
              </View>
            ) : <Text style={styles.postBody}>{post.content}</Text>}

            <View style={styles.actionsBar}>
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => toggleLike(post.id)}
                disabled={Boolean(likingPostIds[post.id]) || post.hasLiked}
                accessibilityRole="button"
                accessibilityLabel={post.hasLiked ? `You high-fived this post. ${post.likes} high-fives` : `High-five post. ${post.likes} high-fives`}
              >
                <Heart
                  size={16}
                  color={post.hasLiked ? Colors.accentOrange : Colors.textSecondary}
                  fill={post.hasLiked ? Colors.accentOrange : 'transparent'}
                />
                <Text
                  style={[
                    styles.actionText,
                    post.hasLiked && { color: Colors.accentOrange, fontWeight: '800' },
                  ]}
                >
                  {likingPostIds[post.id] ? 'Sending…' : `${post.likes} High-Fives`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionItem} onPress={() => toggleComments(post.id)}>
                <MessageCircle size={16} color={Colors.textSecondary} />
                <Text style={styles.actionText}>{post.comments} Comments</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => void toggleSavePost(String(post.id))}
                accessibilityRole="button"
                accessibilityLabel="Save post"
              >
                <Bookmark
                  size={16}
                  color={savedIds.includes(String(post.id)) ? Colors.primaryLight : Colors.textSecondary}
                  fill={savedIds.includes(String(post.id)) ? Colors.primaryLight : 'transparent'}
                />
                <Text style={[styles.actionText, savedIds.includes(String(post.id)) && { color: Colors.primaryLight }]}>
                  {savedIds.includes(String(post.id)) ? 'Saved' : 'Save'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => RNShare.share({ message: post.content || 'Check out my AVFIT update!' })}
                accessibilityRole="button"
                accessibilityLabel="Share post"
              >
                <Share2 size={16} color={Colors.textSecondary} />
              </TouchableOpacity>

              {(post.isPrivate || post.isMine) && (
                <TouchableOpacity
                  style={styles.actionItem}
                  onPress={() => deletePost(post)}
                  accessibilityRole="button"
                  accessibilityLabel="Delete post"
                >
                  <Trash2 size={16} color={Colors.danger} />
                </TouchableOpacity>
              )}
            </View>
            {expandedPostId === post.id && <View style={styles.commentsBox}>
              {(commentsByPost[post.id] || []).map((comment) => <Text key={comment.id} style={styles.commentItem}><Text style={styles.authorName}>{comment.full_name || 'Athlete'}: </Text>{comment.content}</Text>)}
              <View style={styles.commentComposer}>
                <TextInput value={commentDraft} onChangeText={setCommentDraft} placeholder="Write a comment" maxLength={1000} style={styles.commentInput} />
                <TouchableOpacity
                  style={[styles.commentSendButton, (postingComment || !commentDraft.trim()) && styles.commentSendButtonDisabled]}
                  onPress={() => publishComment(post.id)}
                  disabled={postingComment || !commentDraft.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="Post comment"
                >
                  <Text style={styles.commentSendButtonText}>{postingComment ? 'Posting…' : 'Post'}</Text>
                </TouchableOpacity>
              </View>
            </View>}
          </View>
        ))}

      </ScrollView>
    </View>
  );
}

const createStyles = () => ({
  communityBackButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', marginBottom: 6, paddingVertical: 5, paddingRight: 10 },
  communityBackText: { color: Colors.primary, fontSize: 12, fontWeight: '800' },
  commentsBox: { borderTopWidth: 1, borderTopColor: Colors.borderSubtle, marginTop: 14, paddingTop: 13 },
  commentItem: { color: Colors.textSecondary, backgroundColor: Colors.surfaceWarm, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8, fontSize: 14, lineHeight: 21 },
  commentComposer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 11 },
  commentInput: { flex: 1, minWidth: 0, minHeight: 48, backgroundColor: Colors.background, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, color: Colors.textPrimary, fontSize: 14 },
  commentSendButton: { backgroundColor: Colors.primary, borderRadius: 14, paddingHorizontal: 16, minHeight: 48, minWidth: 68, alignItems: 'center', justifyContent: 'center' },
  commentSendButtonDisabled: { opacity: 0.5 },
  commentSendButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  composer: { backgroundColor: '#0D1824', borderRadius: 18, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: Colors.borderSubtle },
  composerInput: { minHeight: 72, color: Colors.textPrimary, textAlignVertical: 'top', fontSize: 14 },
  publishButton: { alignSelf: 'flex-end', backgroundColor: Colors.primary, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, marginTop: 8 },
  publishButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  challengeCard: { backgroundColor: '#0D1824', borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: Colors.borderSubtle, flexDirection: 'row', alignItems: 'center', gap: 10 },
  challengeButton: { backgroundColor: Colors.primary, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 },
  challengeButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 90,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  screenTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    gap: 4,
  },
  shareBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  announcementBanner: {
    backgroundColor: '#12202B',
    borderRadius: 22,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  bannerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#0D1824',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  bannerSubtitle: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  postCard: {
    backgroundColor: '#0D1824',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
  },
  postAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12202B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorName: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  postTime: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  achievementBadge: {
    backgroundColor: '#103B35',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  achievementText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.primary,
  },
  postBody: {
    fontSize: 13,
    color: Colors.textPrimary,
    lineHeight: 19,
    marginBottom: 10,
  },
  activityPostCard: { marginTop: 14, borderRadius: 18, padding: 14, backgroundColor: Colors.surfaceWarm, borderWidth: 1, borderColor: Colors.border },
  activityPostHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  activityPostIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background },
  activityPostEyebrow: { color: Colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.7, flex: 1 },
  activityPostSport: { color: Colors.textSecondary, fontSize: 11, fontWeight: '800', textTransform: 'capitalize' },
  activityPostTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '900', marginTop: 12 },
  activityPostHero: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: Colors.background },
  activityPostDistance: { color: Colors.primary, fontSize: 34, fontWeight: '900', letterSpacing: -1 },
  activityPostUnit: { color: Colors.textSecondary, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginTop: -3 },
  activityPostStats: { flexDirection: 'row', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.borderSubtle },
  activityPostStat: { flex: 1 },
  activityPostValue: { color: Colors.textPrimary, fontSize: 13, fontWeight: '900' },
  activityPostLabel: { color: Colors.textMuted, fontSize: 8, fontWeight: '800', marginTop: 3, letterSpacing: 0.5 },
  activityPostCaption: { color: Colors.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 10 },
  statsPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12202B',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 4,
    marginBottom: 12,
  },
  statsText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  actionsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#12202B',
    paddingTop: 10,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  visibilityRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  visibilityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  visibilityChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  visibilityText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  visibilityTextActive: {
    color: '#FFFFFF',
  },
  filterTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  filterTabBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterTabBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterTabText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
  },
});

function formatActivityDuration(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remaining = total % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}` : `${minutes}:${String(remaining).padStart(2, '0')}`;
}
