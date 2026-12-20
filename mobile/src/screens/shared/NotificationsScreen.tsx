import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, CheckCheck } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/endpoints';
import { NotificationRecord } from '../../api/types';
import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  ScreenContainer,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { formatDisplayDateTime } from '../../utils/format';
import { RADII, TYPOGRAPHY } from '../../theme/tokens';

export function NotificationsScreen() {
  const { colors } = useTheme();
  const [filterUnread, setFilterUnread] = useState(false);
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNotifications(filterUnread ? false : undefined, 1, 30);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [filterUnread]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleMarkRead = async (id: number) => {
    try {
      await markNotificationRead(id);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update notification.');
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not mark all notifications read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <ScreenContainer refreshing={loading} onRefresh={load}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Bell size={20} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>Notifications</Text>
          {unreadCount > 0 && <Badge label={`${unreadCount} unread`} tone="info" />}
        </View>
        {unreadCount > 0 && (
          <Pressable
            onPress={handleMarkAll}
            disabled={markingAll}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
            style={[styles.markAllBtn, { borderColor: colors.border }]}
          >
            <CheckCheck size={15} color={colors.primary} />
            <Text style={[styles.markAllText, { color: colors.primary }]}>Mark all</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.filterRow}>
        <Button
          title="All"
          variant={!filterUnread ? 'primary' : 'secondary'}
          onPress={() => setFilterUnread(false)}
          style={{ flex: 1, minHeight: 40 }}
        />
        <Button
          title="Unread"
          variant={filterUnread ? 'primary' : 'secondary'}
          onPress={() => setFilterUnread(true)}
          style={{ flex: 1, minHeight: 40 }}
        />
      </View>

      {error && <Banner tone="danger" message={error} onRetry={load} />}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="No notifications"
          subtitle={
            filterUnread
              ? 'You have read all your notifications.'
              : 'Payment approvals, rejections, and membership updates will appear here.'
          }
        />
      ) : (
        items.map((item) => (
          <Card
            key={item.id}
            style={
              !item.is_read
                ? { borderColor: colors.primary, backgroundColor: colors.surfaceElevated }
                : undefined
            }
          >
            <View style={styles.itemHeader}>
              <Text style={[styles.itemTitle, { color: colors.text }]}>{item.title}</Text>
              <Badge label={item.is_read ? 'Read' : 'New'} tone={item.is_read ? 'neutral' : 'info'} />
            </View>
            <Text style={[styles.itemBody, { color: colors.textSecondary }]}>{item.body}</Text>
            <View style={styles.itemFooter}>
              <Text style={[styles.itemDate, { color: colors.textMuted }]}>
                {formatDisplayDateTime(item.created_at)}
              </Text>
              {!item.is_read && (
                <Pressable
                  onPress={() => handleMarkRead(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Mark ${item.title} as read`}
                >
                  <Text style={[styles.markOneText, { color: colors.primary }]}>Mark read</Text>
                </Pressable>
              )}
            </View>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    ...TYPOGRAPHY.h1,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    ...TYPOGRAPHY.h3,
    flex: 1,
  },
  itemBody: {
    ...TYPOGRAPHY.body,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemDate: {
    ...TYPOGRAPHY.micro,
  },
  markOneText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
