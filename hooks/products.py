"""Split the site into two products, AUSAXS and pyAUSAXS, that share one build and one search.

Every page under pyausaxs/ belongs to pyAUSAXS, every other page to AUSAXS. The top-level items of the nav carry the
product of their pages, and the templates show only the current product's items: its tabs (partials/tabs.html), its
part of the drawer (partials/nav.html), and its name in the header switcher (partials/header.html). The previous and
next links of the footer stop at the edge of a product, so the last AUSAXS page does not lead into pyAUSAXS.
"""

from mkdocs.exceptions import PluginError
from mkdocs.structure.pages import Page

# the products, in the order of the header switcher: key, name, the folder of their pages ("" for the rest), and a
# one-line description for the switcher
PRODUCTS = [
    {"key": "ausaxs", "name": "AUSAXS", "folder": "", "description": "The engine, the command line and the GUI"},
    {"key": "pyausaxs", "name": "pyAUSAXS", "folder": "pyausaxs/", "description": "The Python package"},
]


def product_of(src_uri):
    for product in reversed(PRODUCTS):
        if src_uri.startswith(product["folder"]):
            return product["key"]


def pages_of(item):
    if isinstance(item, Page):
        yield item
    for child in item.children or []:
        yield from pages_of(child)


def on_nav(nav, config, files, **kwargs):
    homes = {}
    for item in nav.items:
        products = {product_of(page.file.src_uri) for page in pages_of(item)}
        if len(products) != 1:
            raise PluginError(f"products: the nav item '{item.title}' mixes pages of {sorted(products)}")
        item.product = products.pop()
        homes.setdefault(item.product, next(pages_of(item)))
    for product in PRODUCTS:
        if product["key"] not in homes:
            raise PluginError(f"products: no page in the nav belongs to {product['name']}")
        product["url"] = homes[product["key"]].url

    for page in nav.pages:
        if page.next_page and product_of(page.next_page.file.src_uri) != product_of(page.file.src_uri):
            page.next_page.previous_page = None
            page.next_page = None
    return nav


def on_page_context(context, page, **kwargs):
    context["product"] = product_of(page.file.src_uri)
    return context


def on_env(env, **kwargs):
    env.globals["products"] = PRODUCTS
    return env
