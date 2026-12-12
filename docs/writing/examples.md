# Examples: every object, live

Every object you can place in a blog post or a case study, each shown twice: the Markdown to write, then what it
looks like. Copy from here. All the options for each are in [embeds.md](embeds.md); posts themselves are in
[blog.md](blog.md). The example files sit beside this page, in `docs/writing/examples/`.

## An image

A plain Markdown image, next to the file. Click it to see it larger:

```markdown
![This site on a tablet](./examples/phone.jpg)
```

![This site on a tablet](./examples/phone.jpg)

## An image with a caption and a credit

`::image` adds a caption bar. `credit`, `creditUrl` and `license` are for photos someone else took. All of them are
optional:

```markdown
::image[The photo site, as it opens]{src="./examples/photosite.jpg" alt="The photo site's home page" credit="Torsten Young" creditUrl="https://photos.torstenyoung.com" license="All rights reserved"}
```

::image[The photo site, as it opens]{src="./examples/photosite.jpg" alt="The photo site's home page" credit="Torsten Young" creditUrl="https://photos.torstenyoung.com" license="All rights reserved"}

## A grid

Justified rows, every row exactly the full width. Click one to step through the grid:

```markdown
:::grid[Three sites, three shapes]
::image[Photo site, desktop]{src="./examples/photosite.jpg" alt="The photo site on a desktop" credit="Torsten Young" creditUrl="https://photos.torstenyoung.com"}
::image[Extracurricular API]{src="./examples/api-card.jpg" alt="The API's documentation page"}
::image[Iris docs on a tablet]{src="./examples/iris-tablet.jpg" alt="The Iris docs on a tablet"}
::image[This site on a tablet]{src="./examples/phone.jpg" alt="This site on a tablet"}
:::
```

:::grid[Three sites, three shapes]
::image[Photo site, desktop]{src="./examples/photosite.jpg" alt="The photo site on a desktop" credit="Torsten Young" creditUrl="https://photos.torstenyoung.com"}
::image[Extracurricular API]{src="./examples/api-card.jpg" alt="The API's documentation page"}
::image[Iris docs on a tablet]{src="./examples/iris-tablet.jpg" alt="The Iris docs on a tablet"}
::image[This site on a tablet]{src="./examples/phone.jpg" alt="This site on a tablet"}
:::

## A code snippet

Around a code block, with a name, a caption and a Copy button:

````markdown
:::snippet[Each ply's angle, in degrees]{title="layup/plies.py"}
```python
PLIES = [0, 45, -45, 90]
```
:::
````

:::snippet[Each ply's angle, in degrees]{title="layup/plies.py"}
```python
PLIES = [0, 45, -45, 90]
```
:::

Or straight from a file next to the Markdown, here only lines 7 to 9:

```markdown
::snippet[How the thickness is worked out]{src="./examples/plies.py" lines="7-9"}
```

::snippet[How the thickness is worked out]{src="./examples/plies.py" lines="7-9"}

A plain code block gets the same frame, with its language and Copy:

```python
print("hello")
```

## A website

In a browser frame. Outside websites only load after the reader presses Continue:

```markdown
::site[The Iris shader docs]{url="https://shaders.properties"}
```

::site[The Iris shader docs]{url="https://shaders.properties"}

## A repository

Its files and README, like opening it on GitHub:

```markdown
::repo{name="WhyFenceCode/extracurricular-api"}
```

::repo{name="WhyFenceCode/extracurricular-api"}

## A 3D model

To drag and spin, from `public/models/`, with an optional caption and starting angle:

```markdown
::model[The Mark 1 foil]{src="/models/foil-builder.glb" turn="54" tilt="26"}
```

::model[The Mark 1 foil]{src="/models/foil-builder.glb" turn="54" tilt="26"}
