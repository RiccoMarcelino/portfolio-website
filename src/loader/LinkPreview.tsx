// Link Preview — Originkit
// Props set in the preview:
//   previewWidth: 344
//   previewHeight: 172
//
// Vendored as pasted, with two additions for this app:
//   · props are Partial, so a caller can pass only what it cares about
//   · `onActivate`, because here the link is a gate rather than a destination:
//     given one, the click is swallowed and the callback runs instead of the
//     browser navigating. Left out, it navigates exactly as authored.
//
// With no image resolved the panel holds a dark placeholder instead of a broken
// <img>, so it is presentable before a still of the capture exists.

const useIsStaticRenderer = () => false
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion"
import { useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react"

interface ImageValue {
    src: string
    srcSet?: string
    alt?: string
}

interface LinkPreviewProps {
    title: string
    link?: string
    imageMode: "original" | "custom"
    customImage: ImageValue
    previewWidth: number
    previewHeight: number
    radius: number
    shadow: boolean
    shadowColor: string
    textColor: string
    underlineColor: string
    font: any
    /** Given, the click never navigates — this runs instead. */
    onActivate?: () => void
    style?: CSSProperties
}

// Resolve the website's own representative image (og:image) for the link.
// Used in "Original" mode. Falls back to a screenshot if the site has no image.
function originalImage(link?: string): string | undefined {
    if (!link) return undefined
    return `https://api.microlink.io/?url=${encodeURIComponent(link)}&embed=image.url`
}

/**
 * Link Preview
 *
 * An underlined inline link that reveals a floating preview image of the
 * destination on hover. The preview leans toward the cursor. The image can be
 * the link's own live screenshot (Original) or a custom uploaded image.
 */
export default function LinkPreview(userProps: Partial<LinkPreviewProps>) {
    const props = { ...COMPONENT_DEFAULTS, ...userProps } as LinkPreviewProps
    const {
        title = "Lander Studio",
        link = "https://lander.studio/",
        imageMode = "original",
        customImage,
        previewWidth = 520,
        previewHeight = 300,
        radius = 0,
        shadow = true,
        shadowColor = "rgba(0,0,0,0.30)",
        textColor = "#FFFFFF",
        underlineColor = "#FFFFFF",
        font,
        onActivate,
        style,
    } = props

    const isStatic = useIsStaticRenderer()
    const [hovered, setHovered] = useState(false)
    const containerRef = useRef<HTMLSpanElement>(null)

    const x = useMotionValue(0)
    const springX = useSpring(x, { stiffness: 120, damping: 16, mass: 0.6 })
    const translateX = useTransform(springX, [0, 1], [-50, 50])

    const onMove = (e: ReactMouseEvent) => {
        const el = containerRef.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const ratio = (e.clientX - rect.left) / Math.max(1, rect.width)
        x.set(Math.max(0, Math.min(1, ratio)))
    }

    const imgSrc = imageMode === "custom" ? customImage?.src : originalImage(link)
    const imgSrcSet = imageMode === "custom" ? customImage?.srcSet : undefined

    return (
        <span
            ref={containerRef}
            style={{
                position: "relative",
                display: "inline-block",
                width: "auto",
                ...font,
                ...style,
            }}
            onMouseEnter={isStatic ? undefined : () => setHovered(true)}
            onMouseLeave={isStatic ? undefined : () => setHovered(false)}
            onMouseMove={isStatic ? undefined : onMove}
        >
            <a
                href={link}
                target={onActivate ? undefined : "_blank"}
                rel="noreferrer"
                onClick={
                    onActivate
                        ? (e) => {
                              e.preventDefault()
                              onActivate()
                          }
                        : undefined
                }
                style={{
                    color: textColor,
                    textDecoration: "underline",
                    textDecorationColor: underlineColor,
                    textUnderlineOffset: "0.18em",
                    textDecorationThickness: "1.5px",
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    ...font,
                }}
            >
                {title}
            </a>

            <AnimatePresence>
                {hovered && (
                    <motion.div
                        initial={{ opacity: 0, y: 14, scale: 0.92 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.96 }}
                        transition={{
                            type: "spring",
                            stiffness: 260,
                            damping: 22,
                        }}
                        style={{
                            position: "absolute",
                            left: "50%",
                            bottom: "calc(100% + 14px)",
                            x: translateX,
                            marginLeft: -previewWidth / 2,
                            width: previewWidth,
                            height: previewHeight,
                            borderRadius: radius,
                            overflow: "hidden",
                            background: imgSrc ? "#fff" : "#0d0d0d",
                            boxShadow: shadow
                                ? `0 18px 40px ${shadowColor}, 0 2px 8px ${shadowColor}`
                                : "none",
                            border: "1px solid rgba(0,0,0,0.06)",
                            pointerEvents: "none",
                            zIndex: 10,
                        }}
                    >
                        {imgSrc ? (
                            <img
                                src={imgSrc}
                                srcSet={imgSrcSet}
                                alt={title}
                                style={{
                                    width: "100%",
                                    height: "100%",
                                    objectFit: "cover",
                                    display: "block",
                                }}
                                draggable={false}
                            />
                        ) : (
                            // No still of the destination yet. A blank white
                            // panel reads as a broken image, so the placeholder
                            // says what it is instead.
                            <span
                                style={{
                                    display: "flex",
                                    width: "100%",
                                    height: "100%",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    color: "rgba(255,255,255,0.35)",
                                    fontFamily: "inherit",
                                    fontSize: 11,
                                    letterSpacing: "0.18em",
                                    textTransform: "uppercase",
                                }}
                            >
                                no preview yet
                            </span>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </span>
    )
}

const COMPONENT_DEFAULTS = {
    title: "framer.com",
    link: "https://framer.com",
    imageMode: "original",
    previewWidth: 280,
    previewHeight: 174,
    radius: 14,
    shadow: true,
    shadowColor: "rgba(0,0,0,0.30)",
    textColor: "#111111",
    underlineColor: "rgba(17,17,17,0.35)",
    font: {
        fontFamily: "Inter",
        variant: "Bold",
        fontSize: "44px",
        letterSpacing: "-0.02em",
        lineHeight: "1.2em",
    } as any,
}
