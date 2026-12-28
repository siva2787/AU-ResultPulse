import { Queue } from "bullmq";
import { Redis } from "ioredis";

let redisConnection: Redis | null = null;

export function getRedisConnection(): Redis {
  if (!redisConnection) {
    const url = process.env.REDIS_URL ?? "redis://localhost:6379";
    redisConnection = new Redis(url, { maxRetriesPerRequest: null });
  }
  return redisConnection;
}

export const QUEUE_NAMES = {
  PUBLICATION_MONITORING: "publication-monitoring",
  STUDENT_ACQUISITION: "student-acquisition",
  RESULT_VALIDATION: "result-validation",
  NOTIFICATION_DELIVERY: "notification-delivery",
} as const;

export function createQueues() {
  const connection = getRedisConnection();
  return {
    publicationMonitoring: new Queue(QUEUE_NAMES.PUBLICATION_MONITORING, { connection }),
    studentAcquisition: new Queue(QUEUE_NAMES.STUDENT_ACQUISITION, { connection }),
    resultValidation: new Queue(QUEUE_NAMES.RESULT_VALIDATION, { connection }),
    notificationDelivery: new Queue(QUEUE_NAMES.NOTIFICATION_DELIVERY, { connection }),
  };
}
