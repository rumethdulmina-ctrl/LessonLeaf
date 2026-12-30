CREATE TRIGGER dispose_review_image AFTER UPDATE OF status ON improvements
WHEN NEW.status<>'pending'
BEGIN
 DELETE FROM review_images WHERE request_id=NEW.id;
END;
