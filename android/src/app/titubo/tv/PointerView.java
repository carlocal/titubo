package app.titubo.tv;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.View;

/**
 * Puntatore da telecomando: una freccia disegnata sopra TuboTV, mossa con le frecce.
 * Parte vicino all'angolo in basso a destra, dove YouTube mette di solito il pulsante "Salta".
 */
public class PointerView extends View {
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint hintBg = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint hintText = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path arrow = new Path();
    private final String hint;
    private float x = -1, y = -1;
    private long flashUntil = 0;

    public PointerView(Context ctx, String hint) {
        super(ctx);
        this.hint = hint;
        fill.setColor(Color.WHITE);
        stroke.setColor(Color.rgb(255, 0, 51));
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeJoin(Paint.Join.ROUND);
        ring.setColor(Color.argb(150, 255, 0, 51));
        hintBg.setColor(Color.argb(190, 42, 36, 64));
        hintText.setColor(Color.WHITE);
        setFocusable(false);
    }

    /** Posizione di partenza: 86% della larghezza, 78% dell'altezza. */
    public void reset() {
        x = -1;
        y = -1;
        invalidate();
    }

    private void ensurePosition() {
        if (x < 0 && getWidth() > 0) {
            x = getWidth() * 0.86f;
            y = getHeight() * 0.78f;
        }
    }

    /** Passo dello spostamento: piccolo al primo tocco, più rapido tenendo premuto. */
    public float step(int repeat) {
        float base = Math.max(8f, getWidth() / 120f);
        return base * Math.min(6f, 1f + repeat / 3f);
    }

    public void move(float dx, float dy) {
        ensurePosition();
        x = Math.max(0, Math.min(getWidth() - 1, x + dx));
        y = Math.max(0, Math.min(getHeight() - 1, y + dy));
        invalidate();
    }

    public float getPointerX() { ensurePosition(); return x; }
    public float getPointerY() { ensurePosition(); return y; }

    /** Cerchio rosso per un attimo: si vede dove è stato il tocco. */
    public void flash() {
        flashUntil = System.currentTimeMillis() + 300;
        invalidate();
        postDelayed(new Runnable() { public void run() { invalidate(); } }, 320);
    }

    @Override
    protected void onDraw(Canvas c) {
        ensurePosition();
        float u = Math.max(1f, getWidth() / 1920f); // proporzioni pensate per 1920 px
        if (System.currentTimeMillis() < flashUntil) c.drawCircle(x, y, 34 * u, ring);

        arrow.reset();
        arrow.moveTo(x, y);
        arrow.lineTo(x, y + 52 * u);
        arrow.lineTo(x + 14 * u, y + 40 * u);
        arrow.lineTo(x + 26 * u, y + 64 * u);
        arrow.lineTo(x + 36 * u, y + 59 * u);
        arrow.lineTo(x + 24 * u, y + 35 * u);
        arrow.lineTo(x + 42 * u, y + 35 * u);
        arrow.close();
        stroke.setStrokeWidth(5 * u);
        c.drawPath(arrow, fill);
        c.drawPath(arrow, stroke);

        hintText.setTextSize(30 * u);
        float w = hintText.measureText(hint) + 48 * u;
        float left = (getWidth() - w) / 2f, top = 36 * u;
        c.drawRoundRect(left, top, left + w, top + 62 * u, 31 * u, 31 * u, hintBg);
        c.drawText(hint, left + 24 * u, top + 42 * u, hintText);
    }
}
