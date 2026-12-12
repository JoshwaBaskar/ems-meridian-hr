package com.meridianhr.ems.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "audit_logs")
public class AuditLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "actor_user_id") private Long actorUserId;
    @Column(name = "actor_email") private String actorEmail;
    @Column(name = "actor_role") private String actorRole;
    private String action;
    @Column(name = "entity_type") private String entityType;
    @Column(name = "entity_id") private String entityId;
    private String summary;
    @Column(name = "ip_address") private String ipAddress;
    @Column(name = "created_at", updatable = false) private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setActorUserId(Long actorUserId) { this.actorUserId = actorUserId; }
    public void setActorEmail(String actorEmail) { this.actorEmail = actorEmail; }
    public void setActorRole(String actorRole) { this.actorRole = actorRole; }
    public void setAction(String action) { this.action = action; }
    public void setEntityType(String entityType) { this.entityType = entityType; }
    public void setEntityId(String entityId) { this.entityId = entityId; }
    public void setSummary(String summary) { this.summary = summary; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }
}
