---
title: Why Every Photo Deserves a Caption
date: 2026-10-18
tags:
  - obscura
  - architecture
summary: A photo shows what. A caption tells why. Here's how Obscura helps you write them.
---

A photo can stand on its own. But a sentence or two next to it can change how people see it. Where was this? Why did you stop? What happened right before, or right after?

## The Sidecar Files

Obscura keeps all of this next to the photo, in a small YAML file with the same name: the *sidecar*. When you build your site, Obscura creates one for every new photo and fills in what the camera knows: the date, the camera and lens, the exposure. Title, location, caption and tags are up to you.

{{< photo "usa/l1005554" >}}

Take this one. Without a caption, it's a nice facade. With one, it's a small joke about New York. Go and click it to reveal the details.

## The Sidecar Editor

Writing YAML by hand is fine for one photo. For two hundred, it's not. That's why there is `npm run sidecar`: a full-screen editor in your terminal, with a list of your photos on the left and the selected photo, its EXIF data and its fields on the right. It saves as you go, suggests locations and tags you have used before, and shows you which photos still need work.

{{< photo "usa/limg-8634" >}}

The [Sidecar Editor guide](https://github.com/jemayer/obscura/blob/main/docs/sidecar-editor.md) explains every key.

## A Few Tips

- **Keep it short.** One or two sentences are enough. Your photo does the heavy lifting.
- **Tell what the photo can't.** The history of a building, the sound of a street, the reason you were there.
- **Tags are for you, too.** They build pages across all your galleries, so pick a few and use them consistently.
- **"Untitled" is a title.** Not every photo needs a name. A good caption matters more.

Your captions are part of your work. Give them the same care as your photos.
